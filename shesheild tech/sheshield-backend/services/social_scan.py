"""
Social Network Image Misuse Detection Service
Simulates reverse image search across major social media platforms.

In MOCK_MODE, generates realistic simulated results.
Architecture supports swapping in real APIs (Google Vision, TinEye, etc.) later.
"""

import random
import hashlib
from datetime import datetime, timezone

# Platform configurations
PLATFORMS = [
    {
        "name": "Instagram",
        "icon": "📸",
        "base_url": "instagram.com",
        "risk_weight": 1.3,
    },
    {
        "name": "Facebook",
        "icon": "👤",
        "base_url": "facebook.com",
        "risk_weight": 1.2,
    },
    {
        "name": "Twitter / X",
        "icon": "🐦",
        "base_url": "x.com",
        "risk_weight": 1.1,
    },
    {
        "name": "TikTok",
        "icon": "🎵",
        "base_url": "tiktok.com",
        "risk_weight": 1.2,
    },
    {
        "name": "LinkedIn",
        "icon": "💼",
        "base_url": "linkedin.com",
        "risk_weight": 1.0,
    },
    {
        "name": "Snapchat",
        "icon": "👻",
        "base_url": "snapchat.com",
        "risk_weight": 0.9,
    },
]

# Status categories
STATUS_FAKE_PROFILE = "Possible Fake Profile"
STATUS_IMAGE_REUSE = "Image Reuse"
STATUS_UNKNOWN_USAGE = "Unknown Usage"
STATUS_IDENTITY_MISUSE = "Possible Identity Misuse"

# Fake usernames for mock data
FAKE_USERNAMES = [
    "fake_profile123", "unknown.account", "stolen_pics_2026",
    "catfish_alert", "model_photos99", "beauty.repost",
    "random_user_x", "photo_grab_bot", "identity_swap",
    "copycat_acct", "pic_thief_01", "shadow_profile",
    "repost_king", "not_real_456", "fake.influencer",
    "stolen_identity", "impersonator99", "clone_acct_x",
]


def _generate_seed(image_id: str) -> int:
    """Generate a deterministic seed from the image ID so results are consistent."""
    return int(hashlib.md5(str(image_id).encode()).hexdigest()[:8], 16)


def _determine_status(similarity: float, risk_level: str) -> str:
    """Determine the status category based on similarity and risk."""
    if similarity >= 92 and risk_level == "HIGH":
        return STATUS_IDENTITY_MISUSE
    elif similarity >= 85:
        return STATUS_FAKE_PROFILE
    elif similarity >= 65:
        return STATUS_IMAGE_REUSE
    else:
        return STATUS_UNKNOWN_USAGE


def _determine_risk_level(similarity: float) -> str:
    """Determine risk level from similarity percentage."""
    if similarity >= 85:
        return "HIGH"
    elif similarity >= 60:
        return "MEDIUM"
    else:
        return "LOW"


def compute_risk_score(matches: list) -> int:
    """
    Compute an overall misuse risk score (0-100) based on:
    - Number of matches
    - Platform risk weights
    - Similarity percentages
    """
    if not matches:
        return 0

    score = 0.0

    # Base score from number of matches (max 30 points)
    match_count_score = min(30, len(matches) * 8)
    score += match_count_score

    # Weighted similarity score (max 50 points)
    weighted_sim = 0.0
    for match in matches:
        platform_weight = match.get("platform_weight", 1.0)
        sim = match.get("similarity", 0)
        weighted_sim += (sim / 100) * platform_weight

    avg_weighted = weighted_sim / len(matches) if matches else 0
    score += avg_weighted * 50

    # High risk match bonus (max 20 points)
    high_risk_count = sum(1 for m in matches if m.get("risk_level") == "HIGH")
    score += min(20, high_risk_count * 10)

    return min(100, max(0, int(round(score))))


def run_social_scan(image_id: str, image_filename: str = "",
                    mock_mode: bool = True) -> dict:
    """
    Perform a social network scan for image misuse.

    In mock mode, generates realistic simulated results.
    Returns a dict with matches and overall risk score.
    """
    if not mock_mode:
        # Placeholder for real API integration
        return {
            "matches": [],
            "risk_score": 0,
            "platforms_scanned": len(PLATFORMS),
            "scan_time": datetime.now(timezone.utc).isoformat(),
            "message": "Real API integration not yet configured.",
        }

    # --- Mock Mode: Generate Realistic Results ---
    seed = _generate_seed(image_id)
    rng = random.Random(seed)

    # Decide how many matches (0-5, weighted toward 2-4 to demonstrate detection)
    weights = [2, 8, 30, 35, 18, 7]  # probability for 0-5 matches
    num_matches = rng.choices(range(6), weights=weights, k=1)[0]
    # Ensure at least 2 matches for a meaningful demo
    num_matches = max(2, num_matches)

    # Select random platforms
    selected_platforms = rng.sample(PLATFORMS, min(num_matches, len(PLATFORMS)))

    matches = []
    for platform in selected_platforms:
        # Generate similarity (50-99%)
        similarity = round(rng.uniform(52, 98), 1)
        risk_level = _determine_risk_level(similarity)
        status = _determine_status(similarity, risk_level)
        username = rng.choice(FAKE_USERNAMES)

        match = {
            "platform": platform["name"],
            "platform_icon": platform["icon"],
            "profile_url": f"https://{platform['base_url']}/{username}",
            "profile_name": f"@{username}",
            "similarity": similarity,
            "risk_level": risk_level,
            "status": status,
            "platform_weight": platform["risk_weight"],
            "match_type": (
                "Exact Match" if similarity >= 90
                else "Modified Version" if similarity >= 75
                else "Cropped/Edited" if similarity >= 60
                else "Partial Match"
            ),
            "detected_at": datetime.now(timezone.utc).isoformat(),
        }
        matches.append(match)

    # Sort by similarity (highest first)
    matches.sort(key=lambda m: m["similarity"], reverse=True)

    risk_score = compute_risk_score(matches)

    return {
        "matches": matches,
        "risk_score": risk_score,
        "platforms_scanned": len(PLATFORMS),
        "total_matches": len(matches),
        "scan_time": datetime.now(timezone.utc).isoformat(),
        "image_id": str(image_id),
        "image_filename": image_filename,
    }
