import { useFileToolActivity } from "@/hooks/useFileToolActivity";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { PdfToolGuide } from "@/components/pdf/PdfToolGuide";
import { TextToHandwritingTool } from "@/components/pdf/TextToHandwritingTool";

export function TextToHandwritingPage() {
  const [isActive, setIsActive] = useFileToolActivity("/pdf-toolkit/text-to-handwriting");

  return (
    <ToolPageLayout
      title="Text to Handwriting"
      description="Type or paste anything, or upload a PDF, and get it back as handwritten pages for notes and assignments. Nothing is ever uploaded."
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-10">
        <TextToHandwritingTool onActiveChange={setIsActive} />
        {!isActive && <PdfToolGuide slug="text-to-handwriting" />}
      </div>
    </ToolPageLayout>
  );
}
