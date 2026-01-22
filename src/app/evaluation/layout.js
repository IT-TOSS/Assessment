import { ToastProviderWrapper } from "../components/evaluation/ToastProvider";

export const metadata = {
  title: "AI Answer Evaluation System",
  description: "Evaluate student answers against model answers using AI",
};

export default function EvaluationLayout({ children }) {
  return <ToastProviderWrapper>{children}</ToastProviderWrapper>;
}
