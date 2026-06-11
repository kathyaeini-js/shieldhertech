# 🛡️ SheShield Backend API

**AI-powered women's digital safety platform for deepfake detection and image misuse monitoring.**

Developed by **ShieldHer Tech** during **Hack'Her'Thon 3.0**.

---

## 🚀 Quick Start

### Prerequisites

Before running the project, ensure the following are installed:

* Python 3.9+
* MongoDB running locally (`mongodb://localhost:27017`)
* pip (Python Package Manager)

---

## 📥 Installation

### 1. Navigate to the Backend Directory

```bash
cd sheshield-backend
```

### 2. Create and Activate a Virtual Environment

```bash
python -m venv venv
```

**Windows**

```bash
venv\Scripts\activate
```

**macOS/Linux**

```bash
source venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables

Update the `.env` file as needed. Default values are sufficient for local development.

### 5. Start the Server

```bash
python app.py
```

The API will be available at:

```text
http://127.0.0.1:5000
```

---

## 🩺 Health Check

**Endpoint**

```http
GET /api/health
```

**Example**

```http
http://localhost:5000/api/health
```

---

# 📡 API Endpoints

## 🔐 Authentication

| Method | Endpoint             | Auth Required | Description                 |
| ------ | -------------------- | ------------- | --------------------------- |
| POST   | `/api/auth/register` | ❌             | Register a new user         |
| POST   | `/api/auth/login`    | ❌             | Login and receive JWT token |
| POST   | `/api/auth/logout`   | ✅             | Logout user                 |

---

## 🖼️ Image Management

| Method | Endpoint          | Auth Required | Description                           |
| ------ | ----------------- | ------------- | ------------------------------------- |
| POST   | `/api/upload`     | ✅             | Upload image and generate fingerprint |
| GET    | `/api/images`     | ✅             | Retrieve user's uploaded images       |
| DELETE | `/api/images/:id` | ✅             | Delete image record                   |

---

## 🤖 AI Scan

| Method | Endpoint              | Auth Required | Description                      |
| ------ | --------------------- | ------------- | -------------------------------- |
| POST   | `/api/scan/:image_id` | ✅             | Run deepfake and similarity scan |
| GET    | `/api/scan/results`   | ✅             | Retrieve scan results            |

---

## 🚨 Alerts

| Method | Endpoint               | Auth Required | Description         |
| ------ | ---------------------- | ------------- | ------------------- |
| GET    | `/api/alerts`          | ✅             | Get all alerts      |
| POST   | `/api/alerts`          | ✅             | Create manual alert |
| PATCH  | `/api/alerts/:id/read` | ✅             | Mark alert as read  |

---

## 📊 Dashboard

| Method | Endpoint               | Auth Required | Description                         |
| ------ | ---------------------- | ------------- | ----------------------------------- |
| GET    | `/api/dashboard/stats` | ✅             | Get aggregated dashboard statistics |

---

# 🔐 Authentication

All protected endpoints require a JWT token in the request header.

```http
Authorization: Bearer <your_jwt_token>
```

---

## Register User

```bash
curl -X POST http://localhost:5000/api/auth/register \
-H "Content-Type: application/json" \
-d '{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "secure123"
}'
```

---

## Login User

```bash
curl -X POST http://localhost:5000/api/auth/login \
-H "Content-Type: application/json" \
-d '{
  "email": "jane@example.com",
  "password": "secure123"
}'
```

---

# 📤 Upload & Scan Workflow

### Step 1: Upload an Image

```bash
curl -X POST http://localhost:5000/api/upload \
-H "Authorization: Bearer <TOKEN>" \
-F "file=@photo.jpg"
```

### Step 2: Run AI Scan

```bash
curl -X POST http://localhost:5000/api/scan/<image_id> \
-H "Authorization: Bearer <TOKEN>"
```

### Step 3: View Alerts

```bash
curl http://localhost:5000/api/alerts \
-H "Authorization: Bearer <TOKEN>"
```

---

# 📋 API Response Format

## Success Response

```json
{
  "success": true,
  "data": {},
  "message": "Operation completed successfully"
}
```

## Error Response

```json
{
  "success": false,
  "error": "Error description",
  "code": 400
}
```

---

# 🧠 AI/ML Configuration

By default:

```env
MOCK_MODE=True
```

This enables mock deepfake predictions using randomized confidence scores, allowing frontend development and testing without a trained model.

---

## Using a Real Deepfake Detection Model

### Train the Model

```bash
python ml_model/train.py --data_dir ./dataset --epochs 10
```

### Update Environment Variables

```env
MOCK_MODE=False
MODEL_PATH=ml_model/model.h5
```

Ensure the trained model exists at the specified path.

---

## Recommended Datasets

* FaceForensics++
* Celeb-DF v2
* DFDC (Facebook DeepFake Detection Challenge)

---

# 🗂️ Project Structure

```text
sheshield-backend/
│
├── app.py
├── config.py
├── requirements.txt
├── .env
│
├── routes/
│   ├── auth.py
│   ├── upload.py
│   ├── scan.py
│   └── alerts.py
│
├── models/
│   ├── user.py
│   ├── image.py
│   ├── alert.py
│   └── scan_result.py
│
├── services/
│   ├── fingerprint.py
│   ├── deepfake.py
│   └── similarity.py
│
├── ml_model/
│   ├── train.py
│   └── model.h5
│
└── uploads/
```

---

# ⚙️ Environment Variables

| Variable                   | Default Value              | Description                |
| -------------------------- | -------------------------- | -------------------------- |
| `SECRET_KEY`               | your-super-secret-key      | Flask secret key           |
| `JWT_SECRET_KEY`           | jwt-secret-key             | JWT signing key            |
| `JWT_ACCESS_TOKEN_EXPIRES` | 86400                      | Token expiry (seconds)     |
| `MONGO_URI`                | mongodb://localhost:27017/ | MongoDB connection URI     |
| `MONGO_DB_NAME`            | sheshield                  | Database name              |
| `UPLOAD_FOLDER`            | uploads                    | File upload directory      |
| `MAX_CONTENT_LENGTH`       | 5242880                    | Maximum upload size (5MB)  |
| `MOCK_MODE`                | True                       | Enable mock AI predictions |
| `MODEL_PATH`               | ml_model/model.h5          | Path to trained CNN model  |
| `CORS_ORIGINS`             | *                          | Allowed CORS origins       |

---

## 👩‍💻 Team

**ShieldHer Tech**
Hack'Her'Thon 3.0 Project

Building AI-powered solutions to enhance women's digital safety and combat online image misuse.

---

⭐ If you found this project useful, consider giving it a star on GitHub.
