import type { Metadata } from "next";
import { World } from "@/components/World";
import "./world.css";

export const metadata: Metadata = {
  title: "The forest · Garv Thanvi",
  description: "Walk around the forest in the banner, as the knight.",
};

export default function Page() {
  return <World />;
}
