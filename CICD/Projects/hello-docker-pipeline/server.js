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
