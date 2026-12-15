// Some networks stall on IPv6 for several seconds. Prefer IPv4 for all server requests.
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");

/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
