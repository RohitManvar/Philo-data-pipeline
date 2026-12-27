import type { Config } from "tailwindcss";

// Only Tailwind's base reset is used; components are styled in styles/globals.css.
const config: Config = {
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
};

export default config;
