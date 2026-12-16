# AIRKART
## Full-Stack Airline Reservation System & DevOps Deployment

**Project Type:** Full-Stack Web Application with DevOps Automation  
**Deployment Platform:** AWS EC2  
**CI/CD:** GitHub Actions  
**Containerization:** Docker & Docker Compose  
**Container Registry:** GitHub Container Registry (GHCR)

---

# 1. Project Overview

Airkart is a full-stack airline reservation application developed using React and Node.js. It provides an interface for users to search for flights and interact with airline reservation functionality.

The main focus of this project is implementing a practical DevOps workflow to automate application deployment on AWS EC2.

Instead of manually building and deploying the application whenever code changes, I implemented a CI/CD pipeline using GitHub Actions, Docker, GHCR and a self-hosted GitHub Actions runner.

Whenever code is pushed to the main branch, the pipeline automatically builds Docker images, publishes them to GHCR and deploys the updated application to AWS EC2.

# 2. Technology Stack

## Application Development

- Frontend: React.js, Vite, Tailwind CSS
- Backend: Node.js, Express.js
- Database: MongoDB Atlas
- Web Server / Reverse Proxy: Nginx

## DevOps and Cloud Infrastructure

- Operating System: Ubuntu Linux
- Cloud Provider: AWS
- Compute Service: Amazon EC2
- Containerization: Docker
- Container Orchestration: Docker Compose
- CI/CD: GitHub Actions
- Container Registry: GitHub Container Registry (GHCR)
- Server Management: SSH

# 3. Application Architecture

The application follows a frontend-backend architecture.

**Frontend**
- React application.
- Built using Vite.
- Served through Nginx.

**Backend**
- Node.js and Express.js application.
- Exposes REST APIs on port 5000.
- Connects to MongoDB Atlas.

**Database**
- MongoDB Atlas is used as the external database service.

**Nginx Reverse Proxy**

Nginx serves the frontend application and forwards API requests to the backend container.

For example:
- `/` serves the React application.
- `/api/` forwards requests to `http://backend:5000`.

# 4. Docker Containerization

Docker was used to package the frontend and backend applications into separate containers.

## Backend Dockerfile

The backend Dockerfile uses Node.js Alpine as its base image.

Main operations:
1. Set the working directory.
2. Copy package files.
3. Install production dependencies using `npm ci --omit=dev`.
4. Copy application source code.
5. Expose port 5000.
6. Start the Express server.

## Frontend Dockerfile

The frontend uses a multi-stage Docker build.

**Stage 1: Build**

- Uses Node.js Alpine.
- Installs dependencies.
- Builds the React application using `npm run build`.

**Stage 2: Production**

- Uses Nginx Alpine.
- Copies the generated React build into the Nginx web directory.
- Copies the custom Nginx configuration.
- Serves the frontend on port 80.

This approach keeps the final frontend container separate from the Node.js build environment.

## Docker Compose

Docker Compose manages both application containers.

Services:
- `backend`: Express application.
- `frontend`: React application served by Nginx.

A custom bridge network named `airkart-network` allows the containers to communicate using their Compose service names.

The backend port is exposed internally, while the frontend publishes port 80 on the EC2 host.

Production environment variables are supplied through the backend `.env` file and are not committed to GitHub.

# 5. AWS EC2 Deployment

The application was deployed on an Ubuntu EC2 instance.

## Infrastructure Setup

1. Created an AWS EC2 instance.
2. Connected to the instance using SSH.
3. Installed Docker Engine.
4. Installed Docker Compose plugin.
5. Cloned the Airkart GitHub repository.
6. Configured production environment variables.
7. Configured AWS Security Group inbound rules.
8. Built and started the application using Docker Compose.

## Network Configuration

| Port | Purpose |
|---|---|
| 22 | SSH administration |
| 80 | HTTP application access |
| 443 | Reserved for future HTTPS configuration |

The application is currently accessible through the EC2 public IPv4 address over HTTP.

# 6. CI/CD Pipeline Using GitHub Actions

This is the main DevOps component of the project.

A GitHub Actions workflow was created at:

`.github/workflows/ci-cd.yml`

The workflow automates Docker image building, publishing and application deployment.

## 6.1 Workflow Trigger

The pipeline is triggered when code is pushed to the `main` branch.

## 6.2 GitHub-Hosted Runner

The first job runs on:

`ubuntu-latest`

GitHub provides a temporary Ubuntu runner to execute the workflow.

The workflow checks out the source code using:

`actions/checkout@v4`

## 6.3 Docker Buildx

Docker Buildx is configured using:

`docker/setup-buildx-action@v3`

It is used to build the frontend and backend Docker images.

## 6.4 GHCR Authentication

The workflow authenticates with GitHub Container Registry using:

`docker/login-action@v3`

Authentication uses GitHub's automatically provided `GITHUB_TOKEN`.

The workflow has the required permissions:

- `contents: read`
- `packages: write`

## 6.5 Build and Publish Docker Images

The workflow builds two separate images:

**Backend**

`ghcr.io/USERNAME/airkart-backend:latest`

**Frontend**

`ghcr.io/USERNAME/airkart-frontend:latest`

Both images are published to GitHub Container Registry.

GHCR acts as the centralized storage location from which EC2 downloads the application images.

# 7. Self-Hosted GitHub Actions Runner

A self-hosted runner was configured directly on the AWS EC2 instance.

Instead of executing every workflow job on GitHub's hosted infrastructure, the deployment job runs on the EC2 machine.

## Runner Configuration

- Operating System: Ubuntu Linux
- Architecture: x86_64
- Runner Type: Self-hosted
- Runner User: ubuntu

The runner was registered with the Airkart GitHub repository.

It was installed in:

`/home/ubuntu/actions-runner`

The runner executes deployment commands on EC2.

Docker permissions were configured so the Ubuntu user can execute Docker commands.

**Why use a self-hosted runner?**

It allows GitHub Actions to execute deployment commands directly on the server without requiring a separate SSH connection from a GitHub-hosted runner.

# 8. Automated Deployment Process

The deployment job runs after the image-building job succeeds.

It uses:

`needs: build`

The deployment job runs on:

`runs-on: self-hosted`

It is restricted to pushes to the main branch.

The deployment script executes:

**Step 1: Navigate to the project directory**

`cd /home/ubuntu/Airkart`

**Step 2: Pull the latest Docker images**

`docker compose pull`

Downloads the newly published frontend and backend images from GHCR.

**Step 3: Deploy updated containers**

`docker compose up -d`

Creates or recreates containers using the updated images and starts them in detached mode.

**Step 4: Clean unused dangling images**

`docker image prune -f`

Removes unused dangling images to help manage disk space.

# 9. Complete CI/CD Workflow

The final deployment process is:

1. Developer makes changes to the frontend or backend.
2. Developer commits and pushes changes to GitHub's main branch.
3. GitHub Actions detects the push.
4. GitHub-hosted runner checks out the repository.
5. Docker Buildx builds the backend image.
6. Docker Buildx builds the frontend image.
7. Both images are published to GHCR.
8. The EC2 self-hosted runner receives the deployment job.
9. EC2 pulls the latest images from GHCR.
10. Docker Compose updates and starts the application containers.
11. The updated application becomes accessible through the EC2 public IP.

This removes the need to manually build Docker images and deploy containers after every code change.

# 10. Security and Configuration

The following security practices were implemented:

- Production environment variables are stored outside the Git repository.
- `.env` files are excluded using `.gitignore` and `.dockerignore`.
- A separate SSH key pair was created for runner-related SSH access.
- EC2 SSH access was restricted to the administrator's public IP.
- GitHub Actions uses the built-in `GITHUB_TOKEN` for GHCR authentication.
- Docker containers communicate through an internal Docker network.

**Security consideration:** Because the GitHub repository is public and EC2 runs a self-hosted runner, workflow execution must be restricted to trusted code. Branch protection, restricted write access and pull-request isolation are important before treating this as a hardened production setup.

# 11. Testing and Verification

The following deployment checks were performed:

- Successfully built frontend and backend Docker images.
- Verified communication between frontend and backend containers.
- Verified MongoDB Atlas connectivity from the backend.
- Successfully deployed the application on AWS EC2.
- Successfully pulled Docker images from GHCR.
- Verified running containers using `docker compose ps`.
- Verified GitHub Actions workflow execution.
- Successfully tested automatic deployment after changing frontend content and pushing to the main branch.
- Confirmed that the updated content appeared on the live application.

# 12. Challenges and Solutions

## Docker Build Memory Issues

**Problem:** The frontend build failed due to insufficient memory on the initial EC2 instance.

**Solution:** Upgraded the EC2 instance from t3.micro to t3.small and configured swap during troubleshooting.

## Docker Networking

**Problem:** Frontend and backend containers needed to communicate.

**Solution:** Created a custom Docker bridge network and configured Nginx to forward API requests using the backend Compose service name.

## MongoDB Connectivity

**Problem:** The backend initially experienced MongoDB connection timeouts on EC2.

**Solution:** Investigated network connectivity, DNS resolution and Atlas connectivity, then verified successful database connections.

## Automated Deployment

**Problem:** Manual image building and deployment were required after code changes.

**Solution:** Implemented GitHub Actions, GHCR and an EC2 self-hosted runner to automate image publishing and deployment.

# 13. Future Improvements

The following improvements are planned:

1. Configure a custom domain and HTTPS using Let's Encrypt.
2. Implement Docker image versioning using Git commit SHA tags.
3. Add container health checks.
4. Implement automated deployment verification and rollback.
5. Introduce zero-downtime deployment strategies.
6. Improve self-hosted runner security and isolation.
7. Integrate AWS CloudWatch for infrastructure monitoring.
8. Add automated application testing to the CI pipeline.
9. Improve deployment efficiency by building only the images affected by code changes.

# 14. Project Outcome

Airkart demonstrates an end-to-end DevOps deployment workflow for a full-stack web application.

The project combines Linux administration, Docker containerization, Docker Compose networking, Nginx reverse proxy configuration, AWS EC2 infrastructure and GitHub Actions CI/CD automation.

The most significant achievement is the implementation of automated deployment: changes pushed to the main branch trigger Docker image builds, publish the images to GHCR and update the running application on AWS EC2.

**Key Achievement:** Successfully implemented and tested an automated Docker-based CI/CD deployment pipeline using GitHub Actions, GHCR and AWS EC2.
