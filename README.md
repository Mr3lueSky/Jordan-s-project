# Feedback Report Generator

## Environment Setup

### Development Setup

1. Copy the `.env.example` file to `.env`:
   ```
   cp .env.example .env
   ```

2. Update the `.env` file with your actual Firebase configuration values.

### Environment Variables

The following environment variables are required:

- `FIREBASE_API_KEY` - Your Firebase API Key
- `FIREBASE_AUTH_DOMAIN` - Your Firebase Auth Domain
- `FIREBASE_PROJECT_ID` - Your Firebase Project ID
- `FIREBASE_STORAGE_BUCKET` - Your Firebase Storage Bucket
- `FIREBASE_MESSAGING_SENDER_ID` - Your Firebase Messaging Sender ID
- `FIREBASE_APP_ID` - Your Firebase App ID

### Security Notes

**Important**: For client-side web applications, environment variables are not truly "secret" since they are visible to users in the browser. The `.env` file approach is primarily for:

1. **Development convenience** - Easier to manage different configurations
2. **Version control security** - Prevents accidentally committing secrets to Git
3. **Build-time configuration** - Different values for different environments

### Production Deployment

For production deployments:

1. **Netlify**: Add environment variables in Site Settings → Environment Variables
2. **Vercel**: Add environment variables in Project Settings → Environment Variables
3. **GitHub Pages**: Use GitHub Secrets and GitHub Actions for build-time injection

### Firebase Security

Since Firebase configuration is visible on the client-side, protect your data using:

1. **Firebase Security Rules** - Control access to Firestore and Storage
2. **Firebase Authentication** - Ensure only authenticated users can access data
3. **API Key Restrictions** - Restrict your API key to specific domains in Firebase Console

### File Structure

```
├── .env                 # Environment variables (not in version control)
├── .env.example        # Example environment file
├── .gitignore          # Git ignore file
├── config.js           # Configuration management
├── script.js           # Main application logic
├── index.html          # Main HTML file
├── styles.css          # Styles (dark theme)
└── README.md           # This file
```
