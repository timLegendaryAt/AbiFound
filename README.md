# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

**Lovable:** Open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click Share → Publish.

**Azure Static Web Apps:** This repo is set up for deployment to Azure.

1. **Create the Static Web App (first time)**  
   - In [Azure Portal](https://portal.azure.com): Create a resource → **Static Web App**.  
   - Choose your subscription, resource group, name, and **Free** plan.  
   - Under **Deployment details**: choose **GitHub**, sign in, and select this repo and branch (e.g. `main`).  
   - Azure will add a workflow and a **deployment token** secret to your repo. If you already have the workflow (`.github/workflows/azure-static-web-apps.yml`), create the Static Web App **without** “Build Presets” so it doesn’t overwrite the workflow, then add the token as a repo secret.

2. **Add the deployment token to GitHub**  
   - In the Static Web App → **Overview**, copy the **Deployment token** (or use the “Manage deployment token” link).  
   - In GitHub: repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.  
   - Name: use the exact name Azure shows (e.g. `AZURE_STATIC_WEB_APPS_API_TOKEN` or `AZURE_STATIC_WEB_APPS_API_TOKEN_<suffix>`).  
   - Value: paste the deployment token.

3. **Deploy**  
   - Push to `main` (or open/update a PR). The workflow builds the Vite app and deploys to Azure.  
   - Your app will be at `https://<your-app-name>.azurestaticapps.net` (and staging URLs for PRs).

**Supabase:** Ensure production env vars (e.g. Supabase URL and anon key) are set in the Static Web App: **Configuration** → **Application settings**, if your app reads them at build or runtime.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
