import {
  ArrowDownLeft,
  BookOpen,
  BriefcaseBusiness,
  CarFront,
  Gift,
  HeartPulse,
  Laptop,
  ReceiptText,
  RotateCcw,
  Shapes,
  ShoppingBag,
  Sparkles,
  Utensils,
} from "lucide-react";
import { allCategories, categories } from "../lib/spending";

const icons = {
  ArrowDownLeft,
  BookOpen,
  BriefcaseBusiness,
  CarFront,
  Gift,
  HeartPulse,
  Laptop,
  ReceiptText,
  RotateCcw,
  Shapes,
  ShoppingBag,
  Sparkles,
  Utensils,
};

export default function CategoryIcon({ category, size = "regular" }) {
  const item = allCategories[category] || categories.OTHER;
  const Icon = icons[item.icon] || Shapes;

  return (
    <span
      className={`category-icon category-icon--${size}`}
      style={{ "--category-color": item.color }}
      aria-hidden="true"
    >
      <Icon size={size === "small" ? 16 : 19} strokeWidth={1.9} />
    </span>
  );
}

