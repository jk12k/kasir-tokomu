import { redirect } from "next/navigation";

const defaultMenuUrl = "/menu/kopi-senja?tableToken=K7F9A2P9";

export default function HomePage() {
  redirect(defaultMenuUrl);
}
