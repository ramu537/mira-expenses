import AiCaptureDialog from "./AiCaptureDialog";

export default function AiExpenseCaptureModal(props) {
  return <AiCaptureDialog {...props} targetDomain={"EXPENSE"}
    title="Log an expense or money in"
    description="Type what you spent or received. AI extracts the amount, description, and category, then logs it. A receipt or UPI screenshot is optional."
    placeholder="Paid ₹280 for lunch at KFC, or Received ₹85,000 salary today."
    examples={["Paid ₹280 for lunch at KFC.", "Salary credited ₹85,000 today.", "Rahul sent me ₹2,000 via UPI."]}
    submitLabel="Log entry"
    fixedSubmit
    label="What happened?"
    imageLabel="Add a receipt, bill, or UPI screenshot"
    dated={true} />;
}
