from datetime import datetime, timezone

import bcrypt
from bson import ObjectId
from bson.errors import InvalidId


class User:
    """User model — maps to the 'users' MongoDB collection."""

    collection_name = "users"

    @staticmethod
    def create(db, name: str, email: str, password: str) -> dict:
        """Create a new user with a bcrypt-hashed password."""
        password_hash = bcrypt.hashpw(
            password.encode("utf-8"), bcrypt.gensalt()
        ).decode("utf-8")

        user_doc = {
            "name": name,
            "email": email.lower().strip(),
            "password_hash": password_hash,
            "created_at": datetime.now(timezone.utc),
        }
        result = db[User.collection_name].insert_one(user_doc)
        user_doc["_id"] = result.inserted_id
        return user_doc

    @staticmethod
    def find_by_email(db, email: str):
        """Find a user by email address."""
        return db[User.collection_name].find_one({"email": email.lower().strip()})

    @staticmethod
    def find_by_id(db, user_id: str):
        """Find a user by ObjectId."""
        return db[User.collection_name].find_one({"_id": ObjectId(user_id)})

    @staticmethod
    def check_password(stored_hash: str, password: str) -> bool:
        """Verify a password against the stored bcrypt hash."""
        return bcrypt.checkpw(
            password.encode("utf-8"), stored_hash.encode("utf-8")
        )

    @staticmethod
    def update_profile(db, user_id: str, profile_data: dict) -> bool:
        """Update user profile with personal information."""
        allowed_fields = {
            "age", "gender", "occupation",
            "social_media", "most_used_platform",
            "app_usage_hours", "app_specification",
            "phone", "city",
        }
        update_doc = {k: v for k, v in profile_data.items() if k in allowed_fields}
        update_doc["profile_complete"] = True
        update_doc["profile_updated_at"] = datetime.now(timezone.utc)

        try:
            result = db[User.collection_name].update_one(
                {"_id": ObjectId(user_id)},
                {"$set": update_doc},
            )
            return result.modified_count > 0
        except InvalidId:
            return False

    @staticmethod
    def to_json(user: dict) -> dict:
        """Serialize a user document for API responses (exclude password)."""
        data = {
            "id": str(user["_id"]),
            "name": user["name"],
            "email": user["email"],
            "created_at": user["created_at"].isoformat(),
            "profile_complete": user.get("profile_complete", False),
        }
        # Include profile fields if they exist
        for field in ("age", "gender", "occupation", "social_media",
                      "most_used_platform", "app_usage_hours",
                      "app_specification", "phone", "city"):
            if field in user:
                data[field] = user[field]
        return data
