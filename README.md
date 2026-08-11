# Portfolio Website

A fully automated, serverless portfolio website deployed to GitHub Pages with a modern CI/CD pipeline.

## 🏗 Architecture Overview

```mermaid
graph TD
    Dev[Developer] -->|Git Push| GH[GitHub Repository]
    GH -->|Triggers| CI[GitHub Actions]
    
    subgraph "GitHub Pages Deployment"
        CI -->|Upload Artifact| Pages[GitHub Pages]
    end
    
    Pages -->|Global HTTPS Delivery| Users[End Users]
```

## 🚀 Key Implementations

### 1. Continuous Deployment (CI/CD)
- **GitHub Actions:** Automated deployment pipeline triggered on every push to the `main` branch.
- **GitHub Pages:** Free, fast, and reliable static site hosting with built-in HTTPS.
- **Pipeline Workflow:** 
  1. Source code checkout.
  2. Configure GitHub Pages.
  3. Upload site artifacts.
  4. Deploy to GitHub Pages with automatic HTTPS.

### 2. Security
- **XSS Protection:** Implemented HTML sanitization on the admin dashboard to prevent Stored XSS attacks.
- **HTTPS:** Enforced by default via GitHub Pages.

### 3. Content Management
- **Serverless CMS:** The site uses Firebase Firestore and Auth as a serverless backend for content management, eliminating the need for traditional web servers.

---
**Looking to build a similar project?** 
Check out the detailed guides:
- [📖 How To Build It (English)](How-To-Build-It-EN.md)
- [📖 كيف تبني مشروع مشابه (Arabic)](How-To-Build-It-AR.md)
