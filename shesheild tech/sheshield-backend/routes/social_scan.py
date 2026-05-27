"""
Social Scan Routes
POST /api/social-scan/<image_id>  → Run social network misuse scan + deepfake analysis
"""

from flask import Blueprint, current_app, g
from flask_jwt_extended import jwt_required, get_jwt_identity

from models.image import Image
from models.alert import Alert
from services.social_scan import run_social_scan
from services.deepfake import detect_deepfake

social_scan_bp = Blueprint("social_scan", __name__, url_prefix="/api/social-scan")


@social_scan_bp.route("/<image_id>", methods=["POST"])
@jwt_required()
def scan_social_networks(image_id):
    """
    Run a combined social network misuse scan + deepfake analysis on the given image.
    Returns platform matches, risk scores, AND deepfake threat data.
    """
    user_id = get_jwt_identity()
    db = g.db

    # Find the image
    image = Image.find_by_id(db, image_id)
    if not image or str(image["user_id"]) != user_id:
        return {"success": False, "error": "Image not found or access denied", "code": 404}, 404

    mock_mode = current_app.config.get("MOCK_MODE", True)
    model_path = current_app.config.get("MODEL_PATH", "ml_model/model.h5")

    # --- 1. Run deepfake detection ---
    deepfake_result = detect_deepfake(
        image_path=image.get("file_path", ""),
        model_path=model_path,
        mock_mode=mock_mode,
    )

    # --- 2. Run social scan ---
    social_result = run_social_scan(
        image_id=image_id,
        image_filename=image.get("filename", ""),
        mock_mode=mock_mode,
    )

    # --- 3. Compute combined threat score ---
    deepfake_pct = round(deepfake_result["deepfake_score"] * 100, 1)
    misuse_risk = social_result["risk_score"]

    # Weighted: 40% deepfake + 60% misuse
    combined_threat = round(deepfake_pct * 0.4 + misuse_risk * 0.6, 1)

    if combined_threat >= 70:
        threat_level = "HIGH"
    elif combined_threat >= 40:
        threat_level = "MEDIUM"
    else:
        threat_level = "LOW"

    # Determine overall image status
    if deepfake_result["label"] == "deepfake" or combined_threat >= 70:
        image_status = "Suspicious"
    elif deepfake_result["label"] == "suspicious" or combined_threat >= 40:
        image_status = "Suspicious"
    else:
        image_status = "Safe"

    # --- 4. Auto-create alerts ---
    alerts_created = []
    for match in social_result.get("matches", []):
        if match["risk_level"] == "HIGH":
            alert = Alert.create(
                db,
                user_id=user_id,
                image_id=image_id,
                severity=Alert.SEVERITY_HIGH,
                platform=match["platform"],
                message=(
                    f"⚠️ {match['status']} detected on {match['platform']}! "
                    f"Profile: {match['profile_name']} — "
                    f"{match['similarity']}% similarity ({match['match_type']}). "
                    f"Link: {match['profile_url']}"
                ),
            )
            alerts_created.append(Alert.to_json(alert))
        elif match["risk_level"] == "MEDIUM":
            alert = Alert.create(
                db,
                user_id=user_id,
                image_id=image_id,
                severity=Alert.SEVERITY_MEDIUM,
                platform=match["platform"],
                message=(
                    f"Similar image found on {match['platform']}. "
                    f"Profile: {match['profile_name']} — "
                    f"{match['similarity']}% similarity ({match['match_type']})."
                ),
            )
            alerts_created.append(Alert.to_json(alert))

    return {
        "success": True,
        "data": {
            "scan_result": social_result,
            "threat_analysis": {
                "deepfake_score": deepfake_pct,
                "deepfake_label": deepfake_result["label"],
                "misuse_risk": misuse_risk,
                "combined_threat": combined_threat,
                "threat_level": threat_level,
                "image_status": image_status,
            },
            "alerts_created": alerts_created,
        },
        "message": (
            f"Image Status: {image_status} — "
            f"{social_result['total_matches']} match(es) found. "
            f"Threat Level: {threat_level}"
        ),
    }, 200
