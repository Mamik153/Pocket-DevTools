import { useEffect } from "react";
import { bind } from "cuelume";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "@/router";

export default function App() {
  useEffect(() => bind(), []);

  return <RouterProvider router={router} />;
}
