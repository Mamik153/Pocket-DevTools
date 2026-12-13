import { Link } from "@tanstack/react-router";
import { byId } from "@/config/catalog";
import { ToolIcon } from "./ToolIcon";
import styles from "./HeroToolbox.module.css";

const shortcuts = [
  { id: "image-converter", style: styles.camera, label: "Image Toolkit" },
  { id: "prompt-improver", style: styles.spark, label: "Prompt Improver" },
  { id: "qr-barcode-generator", style: styles.qr, label: "QR & Barcode" },
  { id: "loan-emi-calculator", style: styles.calculator, label: "Loan Calculator" },
] as const;

export function HeroToolbox() {
  return (
    <nav aria-label="Tool shortcuts" className={styles.scene}>
      {shortcuts.map(({ id, style, label }) => (
        <Link
          key={id}
          to={byId(id).path}
          state={{ toolOrigin: "/" }}
          data-cuelume-navigate=""
          className={`${styles.shortcut} ${style}`}
        >
          <span className={styles.tile} aria-hidden="true">
            <ToolIcon id={id} className="size-full" />
          </span>
          <span className={styles.label}>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
