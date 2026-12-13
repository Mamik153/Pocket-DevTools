import { trackToolUsed } from "@/lib/analytics";
import { useMemo, useState } from "react";
import { Check, Copy, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addScaffoldChild,
  createInitialScaffold,
  isContainerType,
  removeScaffoldNode,
  scaffoldToPrettyJson,
  type ScaffoldNode,
  type ScaffoldNodeType,
  updateScaffoldNodeKey,
  updateScaffoldNodeType,
} from "@/lib/jsonScaffold";

interface JsonScaffoldBuilderProps {
  onInsertLeft: (json: string) => void;
  onInsertRight: (json: string) => void;
}

interface ScaffoldNodeEditorProps {
  node: ScaffoldNode;
  parentType?: ScaffoldNodeType;
  isRoot?: boolean;
  onNodeTypeChange: (id: string, type: ScaffoldNodeType) => void;
  onNodeKeyChange: (id: string, key: string) => void;
  onAddChild: (id: string) => void;
  onRemove: (id: string) => void;
}

const NODE_TYPE_OPTIONS: ScaffoldNodeType[] = [
  "string",
  "number",
  "boolean",
  "null",
  "object",
  "array",
];

function ScaffoldNodeEditor({
  node,
  parentType,
  isRoot = false,
  onNodeTypeChange,
  onNodeKeyChange,
  onAddChild,
  onRemove,
}: ScaffoldNodeEditorProps) {
  const showKeyInput = parentType === "object";
  const canHaveChildren = isContainerType(node.type);

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-border/70 bg-secondary/20 p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {showKeyInput ? (
            <Input
              value={node.key ?? ""}
              onChange={(event) => onNodeKeyChange(node.id, event.target.value)}
              placeholder="field_name"
              aria-label="Scaffold field name"
              className="h-8 min-w-[120px] flex-1 bg-background/80 text-sm"
            />
          ) : (
            <span className="min-w-[84px] flex-1 px-1 text-xs font-medium text-muted-foreground">
              {isRoot ? "Root object" : "Array item"}
            </span>
          )}

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <Select
              value={node.type}
              onValueChange={(value) => onNodeTypeChange(node.id, value as ScaffoldNodeType)}
            >
              <SelectTrigger
                className="h-8 w-[112px] bg-background/80 text-xs"
                aria-label="Scaffold node type"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NODE_TYPE_OPTIONS.map((typeOption) => (
                  <SelectItem key={typeOption} value={typeOption}>
                    {typeOption}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canHaveChildren ? (
              <Button
                size="sm"
                variant="secondary"
                className="h-8 px-2.5 text-xs"
                onClick={() => onAddChild(node.id)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add child
              </Button>
            ) : null}

            {!isRoot ? (
              <Button
                size="sm"
                variant="ghost"
                aria-label="Remove"
                className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                onClick={() => onRemove(node.id)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {canHaveChildren ? (
        node.children.length ? (
          <div className="ml-3 space-y-2 border-l-2 border-border/70 pl-3">
            {node.children.map((child) => (
              <ScaffoldNodeEditor
                key={child.id}
                node={child}
                parentType={node.type}
                onNodeTypeChange={onNodeTypeChange}
                onNodeKeyChange={onNodeKeyChange}
                onAddChild={onAddChild}
                onRemove={onRemove}
              />
            ))}
          </div>
        ) : (
          <p className="ml-3 pl-3 text-xs text-muted-foreground">
            No children yet. Add one to build nested JSON.
          </p>
        )
      ) : null}
    </div>
  );
}

export function JsonScaffoldBuilder({ onInsertLeft, onInsertRight }: JsonScaffoldBuilderProps) {
  const [rootNode, setRootNode] = useState<ScaffoldNode>(() => createInitialScaffold());
  const [copied, setCopied] = useState(false);

  const previewJson = useMemo(() => scaffoldToPrettyJson(rootNode), [rootNode]);

  const editRoot = (update: (root: ScaffoldNode) => ScaffoldNode) => {
    trackToolUsed("json-scaffold");
    setRootNode(update);
  };

  const handleReset = () => {
    setRootNode(createInitialScaffold());
  };

  const handleCopy = async () => {
    if (!previewJson) return;
    trackToolUsed("json-scaffold");
    await navigator.clipboard.writeText(previewJson);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="grid gap-4 lg:grid-cols-12 items-start">
      <Card className="lg:col-span-7">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="text-base">Scaffold Builder</CardTitle>
              <CardDescription>
                Build JSON structure with field names, types, and nested containers.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" className="shrink-0" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset scaffold
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <ScaffoldNodeEditor
            node={rootNode}
            isRoot
            onNodeTypeChange={(id, type) =>
              editRoot((previous) => updateScaffoldNodeType(previous, id, type))
            }
            onNodeKeyChange={(id, key) =>
              editRoot((previous) => updateScaffoldNodeKey(previous, id, key))
            }
            onAddChild={(id) => editRoot((previous) => addScaffoldChild(previous, id))}
            onRemove={(id) => editRoot((previous) => removeScaffoldNode(previous, id))}
          />
        </CardContent>
      </Card>

      <Card className="lg:col-span-5">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Scaffold Output</CardTitle>
              <CardDescription>Live preview generated from the scaffold model.</CardDescription>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => void handleCopy()}>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={previewJson}
            readOnly
            className="h-[260px] lg:h-[300px] font-mono text-sm"
            aria-label="Scaffold JSON output"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onInsertLeft(previewJson)}>
              Insert into Left
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onInsertRight(previewJson)}>
              Insert into Right
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
