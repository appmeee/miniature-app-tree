# AppMeee Setup Instructions

## 🚀 Quick Setup Guide

### 1. GitHub Setup

First, create a new repository on GitHub:

1. Go to [github.com/new](https://github.com/new)
2. Name it `AppMeee`
3. Keep it private or public (your choice)
4. Don't initialize with README (we already have one)
5. Create the repository

Then push your local code:

```bash
# Add the remote repository
git remote add origin https://github.com/YOUR_USERNAME/AppMeee.git

# Push to GitHub
git branch -M main
git push -u origin main
```

### 2. Supabase Setup

1. **Create a Supabase Project**
   - Go to [supabase.com](https://supabase.com)
   - Create a new project
   - Save your project URL and anon key

2. **Run the Migration**
   - Go to SQL Editor in Supabase dashboard
   - Copy and paste the content from `supabase/migrations/20250130_initial_schema.sql`
   - Run the query

3. **Enable Realtime**
   - Go to Database → Replication
   - Enable replication for `messages` and `conversations` tables

### 3. Vercel Deployment

1. **Install Vercel CLI** (if not already installed)
   ```bash
   npm i -g vercel
   ```

2. **Deploy to Vercel**
   ```bash
   vercel
   ```

   Follow the prompts:
   - Set up and deploy? Yes
   - Which scope? (Select your account)
   - Link to existing project? No
   - What's your project's name? appmeee
   - In which directory is your code located? ./
   - Want to override the settings? No

3. **Add Environment Variables**

   Go to your Vercel project settings and add these environment variables:

   ```
   # Database (Use Supabase connection string)
   DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres

   # NextAuth
   NEXTAUTH_URL=https://your-app.vercel.app
   NEXTAUTH_SECRET=(generate with: openssl rand -base64 32)

   # Supabase
   NEXT_PUBLIC_SUPABASE_URL=https://[YOUR-PROJECT-REF].supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

   # OAuth (add when ready)
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   SLACK_CLIENT_ID=
   SLACK_CLIENT_SECRET=
   DISCORD_CLIENT_ID=
   DISCORD_CLIENT_SECRET=

   # Security
   ENCRYPTION_KEY=(generate with: openssl rand -hex 32)
   ```

4. **Set up GitHub Integration**
   - Go to Vercel project settings
   - Connect your GitHub repository
   - Enable automatic deployments on push to main

### 4. GitHub Actions Setup

Add these secrets to your GitHub repository (Settings → Secrets):

- `VERCEL_TOKEN`: Get from [vercel.com/account/tokens](https://vercel.com/account/tokens)
- `VERCEL_ORG_ID`: Found in Vercel project settings
- `VERCEL_PROJECT_ID`: Found in Vercel project settings

### 5. Local Development

For local development with all features:

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp apps/web/.env.example apps/web/.env.local
   ```

2. Fill in your environment variables

3. Run development server:
   ```bash
   bun dev
   ```

### 6. Testing the Deployment

After deployment:

1. Visit your Vercel URL
2. Try the demo login (username: `demo`, password: `demo123`)
3. Check that all features work:
   - Settings modal
   - Search (press `/`)
   - Command palette (Cmd+K)
   - Ambient modes

### 📱 Next Steps

Once your MVP is deployed:

1. **Set up OAuth providers** for real authentication
2. **Configure custom domain** in Vercel
3. **Enable Vercel Analytics** for monitoring
4. **Set up error tracking** (e.g., Sentry)
5. **Configure rate limiting** for production

### 🔒 Security Checklist

Before going to production:

- [ ] Change all default passwords
- [ ] Enable 2FA on all services
- [ ] Review and tighten RLS policies in Supabase
- [ ] Set up proper CORS policies
- [ ] Configure rate limiting
- [ ] Enable audit logging
- [ ] Set up monitoring and alerts

### 🆘 Troubleshooting

**Build fails on Vercel:**
- Check that all environment variables are set
- Ensure Bun is set as the package manager in vercel.json

**Supabase connection issues:**
- Verify your connection string is correct
- Check that RLS is enabled but policies allow access

**OAuth not working:**
- Ensure redirect URLs match exactly
- Check that all OAuth secrets are correctly set

---

## Support

If you run into issues:
1. Check the Vercel deployment logs
2. Review Supabase logs for database errors
3. Open an issue on GitHub

Happy deploying! 🚀