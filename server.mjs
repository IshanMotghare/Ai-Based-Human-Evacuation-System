import dgram from "node:dgram"
import { createServer } from "node:http"
import os from "node:os"
import next from "next"

const dev = !process.argv.includes("--production") && process.env.NODE_ENV !== "production"
const port = Number(process.env.PORT || 3000)
const app = next({ dev })
const handle = app.getRequestHandler()
const discoveryPort = 4210

await app.prepare()

const discovery = dgram.createSocket("udp4")
function getLanAddress(remoteAddress) {
    const remoteParts = remoteAddress.split(".")
    const interfaces = os.networkInterfaces()
    const addresses = Object.values(interfaces).flat().filter(Boolean)
    const matching = addresses.find((entry) => {
        if (entry.family !== "IPv4" || entry.internal) return false
        const parts = entry.address.split(".")
        return parts.slice(0, 3).join(".") === remoteParts.slice(0, 3).join(".")
    })
    return matching?.address || "127.0.0.1"
}

discovery.on("message", (message, remote) => {
    if (message.toString() !== "EVACUATION_SERVER_DISCOVERY") return
    const serverAddress = getLanAddress(remote.address)
    const response = Buffer.from(`EVACUATION_SERVER:http://${serverAddress}:${port}`)
    discovery.send(response, remote.port, remote.address)
})
discovery.bind(discoveryPort, "0.0.0.0")

const server = createServer((request, response) => handle(request, response))
server.listen(port, "0.0.0.0", () => {
    console.log(`Evacuation server running on http://0.0.0.0:${port}`)
    console.log(`Hardware discovery listening on UDP ${discoveryPort}`)
})