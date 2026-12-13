import { useState, type ReactNode } from "react";
import { Button } from "./button";
import { MobileFullScreenDrawer } from "./mobile-drawer";

interface MobileReviewDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  nextLabel: string;
  reviewTitle: string;
  children: ReactNode;
  review: ReactNode;
}

/** Input values live in the tool so switching screens never clears the form. */
export function MobileReviewDrawer({
  open, onClose, title, nextLabel, reviewTitle, children, review,
}: MobileReviewDrawerProps) {
  const [reviewing, setReviewing] = useState(false);

  function finish() {
    setReviewing(false);
    onClose();
  }

  return (
    <MobileFullScreenDrawer
      open={open}
      title={reviewing ? reviewTitle : title}
      backLabel={reviewing ? "Edit" : "Back"}
      onClose={reviewing ? () => setReviewing(false) : finish}
      rightAction={reviewing ? <Button variant="ghost" className="text-primary" onClick={finish}>Done</Button> : undefined}
      footer={!reviewing && (
        <Button className="h-12 w-full text-base" onClick={() => setReviewing(true)}>
          {nextLabel}
        </Button>
      )}
    >
      {reviewing ? review : children}
    </MobileFullScreenDrawer>
  );
}
