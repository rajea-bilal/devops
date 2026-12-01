# Hello Docker Pipeline: building and pushing a Docker image with GitHub Actions

My goal for this challenge was to take a small app, package it as a Docker image, and push that image to Docker Hub, without doing any of it by hand. GitHub Actions had to do the building and pushing for me every time I pushed code.

I wanted to understand how the pieces connect: my code, the Dockerfile, the workflow file, GitHub Secrets and Docker Hub. I also ran into three errors along the way, which taught me more than the parts that worked first time!

## What I built

- `server.js` - a tiny Node.js web server that sends back one HTML page
- `package.json` - mainly there so I can use `import` syntax
- `Dockerfile` - the recipe Docker follows to package the app into an image
- `.github/workflows/docker-pipeline.yaml` - the workflow that builds the image and pushes it to Docker Hub
- GitHub Secrets - where I keep my Docker Hub username and token so they're not in my code
- Docker Hub - where the finished image ends up, so I can pull it on any machine

The full flow looks like this:

1. I push code to GitHub.
2. The push triggers the GitHub Actions workflow.
3. GitHub starts a fresh Ubuntu machine.
4. The workflow copies my repo code onto that machine.
5. It logs in to Docker Hub using my credentials from GitHub Secrets.
6. It sets up the Docker build tool.
7. It builds a Docker image from the Dockerfile inside my project folder.
8. It pushes the image to Docker Hub.

The only thing I do by hand is step 1. Everything after that is the CI/CD part.

![The completed workflow with every step passing](./images/beauty.png)

## 1. Choosing what the app should be

The challenge only said "a basic app", so at first I wasn't sure what that meant. Should it be a full-stack app, an HTML page or a single file?

I realised the app itself doesn't really matter here. The challenge is about the pipeline, and the app is just something to put in the box. A full-stack app with a database would only give me more things that could break.

I thought about a static HTML page, but I decided on a small JavaScript file instead, because I'd used Node recently for my custom GitHub Action and it would give me a bit more Docker practice. The JavaScript file is the web server itself: when someone visits the page, it builds the HTML and sends it back.

## 2. Writing the Node.js server

I used Node's built-in `http` module. It comes with Node, so I didn't need to install Express or anything else. That meant no dependencies, no `node_modules` folder and fewer things to go wrong in the pipeline.

I wanted to use `import` syntax, so I ran `npm init -y` inside the project folder to create a `package.json`, then added `"type": "module"` to it.

```json
{
  "name": "hello-docker-pipeline",
  "version": "1.0.0",
  "description": "",
  "main": "server.js",
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1",
    "start": "node server.js"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "type": "module"
}
```

```js
import http from "node:http";

const PORT = 3000;
const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });

  res.end(
    `<h1>Welcome to my Node app</h1>
    <ol>
    <li>App code is pushed to Github</li>
    <li>That push triggers GitHub actions workflow</li>
    <li>Starts a fresh ubuntu machine</li>
    <li>Copies repo code onto the machine</li>
    <li>Logs into Docker Hub using my credentials accesed from GitHub Secrets</li>
    <li>Sets up the Docker build tool</li>
     <li>Build Docker image from Dockerfile inside project folder</li>
    <li>Pushes image to Docker Hub</li>
    <li>Voila!</li>
    </ol>`,
  );
});

server.listen(PORT, () => {
  console.log(`The server is running on port ${PORT}`);
});
```

1. `import http from "node:http"` loads Node's built-in web server toolbox. The `node:` part makes it clear it's built into Node and not a package from npm.
2. `createServer` takes a function that runs every time someone visits the page. It gets two things: `req` (what the visitor asked for) and `res` (what I send back).
3. `res.writeHead` sets the status code to `200` (everything worked) and the `Content-Type` to `text/html`, so the browser shows a page and not plain text.
4. `res.end` sends the HTML and finishes the response. Without it, the browser keeps loading forever.
5. `server.listen` switches the server on and makes it wait for visitors on port 3000.

I put the port in a `PORT` variable so I only have to change it in one place. I used a template string in the log so the message always shows the right port.

I don't need any API routes. Every visitor gets the same page.

Before going anywhere near Docker, I tested it locally with `npm start` and opened `localhost:3000`.

## 3. Writing the Dockerfile

```dockerfile
FROM node:26-alpine

WORKDIR /app

COPY package*.json ./

COPY . .

RUN npm install

EXPOSE 3000

CMD ["node", "server.js"]
```

- `FROM` is the ready-made image I start from.
- `WORKDIR` is the folder inside the container where everything happens.
- `COPY` puts my files into the container. `package.json` has to be copied too, otherwise Node inside the container won't know about `"type": "module"` and the `import` line breaks.
- `EXPOSE` documents which port the app listens on. It matches the `PORT` in `server.js`.
- `CMD` is what runs when the container starts.

`RUN npm install` isn't strictly needed because the app has no dependencies, but it doesn't break anything.

### Picking the right Node image

My first Dockerfile started from plain Alpine:

```dockerfile
FROM alpine:3.23
```

Alpine is a tiny Linux image, but it doesn't come with Node installed, so `npm` and `node` wouldn't exist inside it. I needed a starting image that already had Node.

The official `node` page on Docker Hub has a huge list of tags, which was confusing at first. Each tag is just a Node version plus the Linux it's built on. For example, `26.14.0-alpine3.24` means Node version 26 on Alpine 3.24.

- `alpine` is the smallest.
- `bookworm` and `trixie` are Debian, which is bigger.
- `slim` is a trimmed-down Debian.
- `lts` means Long Term Support, the stable version.
- `alpha` tags are unfinished test versions, so I avoided them.

I chose `node:26-alpine`. It's the stable LTS version, it's small, and it's locked to version 26 so it won't suddenly jump to 27 and surprise me. I avoided plain `node` or `node:latest` because it's over 400 MB and changes over time.

## 4. Creating a Docker Hub access token

GitHub needs to log in to Docker Hub as me. I didn't want to use my real password, so I created a personal access token in Docker Hub under **Account settings → Personal access tokens**.

A token is like a password, except I can have several and revoke each one whenever I want.

![Creating a personal access token on Docker Hub](./images/personal-access-token.png)

Look closely at the **Repository permissions** box: I left it on **Repo Public Read-only**. That came back to bite me later (see error 3)!

## 5. Storing my credentials as GitHub Secrets

I saved my Docker Hub username and the token as repository secrets under **Settings → Secrets and variables → Actions**:

- `DOCKERHUB_USERNAME`
- `DOCKERHUB_TOKEN`

The names have to match the workflow file exactly, capital letters included.

![Docker Hub username and token stored as GitHub repository secrets](./images/setup-dockerhub-credentials-as-github-secrets.png)

## 6. Writing the workflow

I didn't know which actions to use for logging in and building, so I asked Gordon, Docker's AI assistant. It pointed me to Docker's official `docker/login-action` and `docker/build-push-action`.

![Asking Gordon which GitHub Actions to use for Docker](./images/chat-with-Docker-hub-for-syntax.png)

I also learned how to find an action's docs: the `uses:` line is basically an address. `docker/build-push-action@v7` lives at `github.com/docker/build-push-action`. The **Inputs** table in the README lists every setting I can put under `with:`. At first I was searching on Docker Hub, which only shows images, not actions.

The workflow file has to live in `.github/workflows/` at the root of the repo, not inside my project folder.

This was my very first version of the workflow:

```yaml
name: Docker Pipeline

on:
  push:
    path:
      - "CICD/Projects/hello-docker-pipeline"
      - ".github/workflows/docker-pipeline.yaml"

jobs:
  build-docker:
    runs-on: ubuntu-machine

    steps:
      - name: check out repo
        uses: actions/checkout@v6

      - name: Log in to Docker Hub
        uses: docker/login-action@v4
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}

      - name: Set up Docker Buildx # prepares the build tool
        uses: docker/setup-buildx-action@v4

      - name: Build Docker image and push # builds Docker image from Dockerfile and pushes to Docker Hub
        uses: docker/build-push-action@v7
        with:
          push: true
          tags: ${{ secrets.DOCKERHUB_USERNAME}}/your-image:latest
```

It had a few problems, which I found one at a time.

## 7. Errors I ran into

### Error 1: the job waited forever

My first run never started. It just sat there saying **"Waiting for a runner to pick up this job..."**

![The job stuck waiting for a runner](./images/first-error.png)

The cause was this line:

![runs-on set to ubuntu-machine](./images/mistake-in-name.png)

`runs-on` tells GitHub which kind of machine to start, and GitHub only has machines with specific names. `ubuntu-machine` isn't one of them, so GitHub kept waiting for a machine that would never turn up. It doesn't fail on its own; it just waits. I cancelled the run and changed it to `ubuntu-latest`.

```yaml
    runs-on: ubuntu-latest
```

While fixing this I also found:

- I'd written `path:` instead of `paths:`. GitHub ignores `path`, so my filter wasn't doing anything.
- My path didn't include the files inside the folder. It needs `/**` at the end to mean "everything inside this folder".

At one point I changed the filter to `"CICD/**"`, which was too broad because it also caught my custom actions project:

![Workflow file with the CICD/** filter and the your-image placeholder](./images/original-workflow-file-with-errors.png)

I narrowed it down to just this project:

```yaml
on:
  push:
    paths:
      - "CICD/Projects/hello-docker-pipeline/**"
      - ".github/workflows/docker-pipeline.yaml"
```

### Error 2: "open Dockerfile: no such file or directory"

The next run got further, but the build step failed:

![Build step failing because it couldn't find the Dockerfile](./images/second-error-line-186.png)

The build step was looking for a Dockerfile at the root of the repo, but mine lives in `CICD/Projects/hello-docker-pipeline`. I fixed it by adding `context` to the build step's settings:

```yaml
      - name: Build Docker image and push # builds Docker image from Dockerfile and pushes to Docker Hub
        uses: docker/build-push-action@v7
        with:
          context: ./CICD/Projects/hello-docker-pipeline
          push: true
          tags: ${{ secrets.DOCKERHUB_USERNAME}}/hello-docker-pipeline:latest
```

`context` tells the build "this folder is where the build happens". Docker then finds the Dockerfile in that folder automatically, and `COPY . .` copies from that folder and not from my whole repo.

I also changed the image name from the placeholder `your-image` to `hello-docker-pipeline`.

### Error 3: "401 Unauthorized: access token has insufficient scopes"

This time the image built successfully, but the push failed:

![The build-and-push step failing](./images/third-error.png)

![401 Unauthorized: access token has insufficient scopes](./images/third-error-detail.png)

"Scopes" means permissions. Logging in worked, so my username and token were valid. But the token was **read-only**, which meant it could log in and download but not upload.

I edited the token's permissions on Docker Hub to **Read & Write**. Because I edited the same token, the token itself didn't change, so I didn't need to update the GitHub secret. I just clicked **Re-run all jobs** on the failed run. Re-running uses the same commit again, so I didn't need to push any new code.

## 8. It worked!

This is the final workflow file after all the fixes:

```yaml
name: Docker Pipeline

on:
  push:
    paths:
      - "CICD/Projects/hello-docker-pipeline/**"
      - ".github/workflows/docker-pipeline.yaml"

jobs:
  build-docker:
    runs-on: ubuntu-latest

    steps:
      - name: check out repo
        uses: actions/checkout@v6

      - name: Log in to Docker Hub
        uses: docker/login-action@v4
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}

      - name: Set up Docker Buildx # prepares the build tool
        uses: docker/setup-buildx-action@v4

      - name: Build Docker image and push # builds Docker image from Dockerfile and pushes to Docker Hub
        uses: docker/build-push-action@v7
        with:
          context: ./CICD/Projects/hello-docker-pipeline
          push: true
          tags: ${{ secrets.DOCKERHUB_USERNAME}}/hello-docker-pipeline:latest
```

Every step went green:

![Every step of the workflow passing](./images/beauty.png)

And the image showed up on Docker Hub with a `latest` tag:

![hello-docker-pipeline image on Docker Hub](./images/docker-image-pushed-sucessfully.png)

## 9. Pulling the image back down and running it

To prove the whole thing worked, I pulled the image from Docker Hub to my MacBook.

My first pull failed with **"no matching manifest for linux/arm64/v8"**. My MacBook has an ARM chip, but GitHub's Ubuntu machine is `amd64` (Intel/AMD style), so it only built the image for `amd64`. There was no version for my Mac's chip.

```bash
docker pull rajea/hello-docker-pipeline:latest
```

I added `--platform linux/amd64` to tell Docker to download the `amd64` version anyway. Docker Desktop translates it so it still runs.

```bash
docker pull rajea/hello-docker-pipeline:latest --platform linux/amd64
```

![Pulling the built image from Docker Hub](./images/pulled-built-image-from-dockerhub.png)

Then I ran it with port 3000 published, so my browser could reach the app inside the container:

```bash
docker run -p 3000:3000 rajea/hello-docker-pipeline:latest
```

The left number is my Mac's port and the right number is the container's port.

![The app running in the browser at localhost:3000](./images/app-in-browser.png)

The full circle: my code went from my Mac to GitHub, GitHub Actions built it, pushed it to Docker Hub, and I pulled it back down and saw it in my browser. I never built or uploaded anything by hand.

## What I learned

- This is the bit that confused me at first. CI/CD isn't a separate tool, it's just the name for the whole automated process. In this project it's the workflow file, and GitHub Actions is what runs it. Building the image is the CI part and pushing it to Docker Hub is the CD part.
- The error logs actually tell you what's wrong. I just had to slow down and read them properly instead of panicking at the red cross.
- A token can let you log in and still not let you push. Mine was read-only, so login worked fine and then the push got blocked.
- All my workflows sit in the same .github/workflows folder, so if the path filter is too broad (I had CICD/\*\* at one point) one push sets off every workflow. Each workflow should only watch its own project folder and its own yaml file.
- Ctrl + C didn't actually stop my container. Node inside Docker can ignore it, so the container kept running in the background and held on to port 3000. Next time I tried to run it I got "port is already allocated". docker ps shows what's running and docker stop stops it.
- When I push new code the image on Docker Hub gets updated, but not the one on my Mac. I have to pull it again to see the changes. While I'm still editing it's way quicker to just run npm start.

## Next steps

- Build a multi-platform image (`linux/amd64` and `linux/arm64`) using the `platforms` input and `docker/setup-qemu-action`, so it pulls cleanly on my Mac without `--platform`.
- Narrow the `paths` filters in my other workflows so they stop running on every push.
