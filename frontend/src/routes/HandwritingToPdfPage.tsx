import { useFileToolActivity } from "@/hooks/useFileToolActivity";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { HandwritingToPdfTool } from "@/components/pdf/HandwritingToPdfTool";
import { PdfToolGuide } from "@/components/pdf/PdfToolGuide";

export function HandwritingToPdfPage() {
  const [isActive, setIsActive] = useFileToolActivity("/pdf-toolkit/handwriting-to-pdf");

  return (
    <ToolPageLayout
      title="Handwriting to PDF"
      description="Upload a handwritten PDF or photos to read and re-typeset into clean computer fonts, or keep the handwriting and clean up the scan. Everything runs in your browser."
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-10">
        <HandwritingToPdfTool onActiveChange={setIsActive} />
        {!isActive && <PdfToolGuide slug="handwriting-to-pdf" />}
      </div>
    </ToolPageLayout>
  );
}
