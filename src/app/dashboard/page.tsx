import { redirect } from "next/navigation";

// Practice is the only thing a student does here now, so the dashboard just sends them
// straight there instead of showing an empty landing page in between.
export default function Dashboard() {
  redirect("/practice");
}
