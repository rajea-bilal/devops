import http from "node:http";

const PORT = 3000;
const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });

  res.end(
    `<h1>Welcome to my Node app</h1>
    <ol></ol>
    <li>App code is pushed to Github</li>
    <li>That push triggers GitHub actions workflow</li>
    <li>The workflow builds a Docker image of the repo</li>"
    <li>Logs into Docker Hub using my credentials stored inside GitHub Secrets</li>"
    <li>Pushes the image to Docker Hub</li>`,
  );
});

server.listen(PORT, () => {
  console.log(`The server is running on port ${PORT}`);
});
