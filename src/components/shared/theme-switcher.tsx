import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button, type ButtonProps } from "./button";

export { ThemeProvider } from "next-themes";

type ThemeSwitcherProps = {
  className?: string;
} & ButtonProps;

export function ThemeSwitcher({ variant = "ghost", size = "icon", className }: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();

  const changeThemeValue =
    theme === "dark"
      ? "light"
      : theme === "light"
        ? "dark"
        : typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "light"
          : "dark";

  return (
    <Button
      aria-label='Toggle theme'
      className={className}
      onClick={() => setTheme(changeThemeValue)}
      size={size}
      variant={variant}
    >
      <Sun
        className='absolute rotate-0 scale-100 transition-all duration-50 dark:rotate-90 dark:scale-0'
        size={18}
        strokeWidth={2}
      />
      <Moon
        className='absolute rotate-90 scale-0 transition-all duration-50 dark:rotate-0 dark:scale-100'
        size={18}
        strokeWidth={2}
      />
    </Button>
  );
}
