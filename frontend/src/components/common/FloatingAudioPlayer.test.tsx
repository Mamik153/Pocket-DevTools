import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createIdleWaveform, FloatingAudioPlayer } from "./FloatingAudioPlayer";

describe("FloatingAudioPlayer", () => {
  it("renders collapsed floating orb and expanded card cleanly", () => {
    const collapsedHtml = renderToStaticMarkup(
      <FloatingAudioPlayer
        open
        instanceKey="test-1"
        expanded={false}
        onClose={vi.fn()}
        collapsedAriaLabel="Expand player"
        onCollapsedClick={vi.fn()}
        title="track.mp3"
        subtitle="Now playing"
        waveform={createIdleWaveform()}
        progressLeftLabel="0:10"
        progressRightLabel="1:20"
        progressValue={10}
        progressMax={80}
        seekAriaLabel="Seek audio"
        onSeek={vi.fn()}
        isPlaying
        onTogglePlayPause={vi.fn()}
        onStepBack={vi.fn()}
        stepBackLabel="Back 10 seconds"
        stepBackContent="−10s"
        onStepForward={vi.fn()}
        stepForwardLabel="Forward 10 seconds"
        stepForwardContent="+10s"
        onStop={vi.fn()}
      />,
    );
    expect(collapsedHtml).toContain('aria-label="Expand player"');

    const expandedHtml = renderToStaticMarkup(
      <FloatingAudioPlayer
        open
        instanceKey="test-1"
        expanded
        allowCollapse
        onExpandedChange={vi.fn()}
        onClose={vi.fn()}
        collapsedAriaLabel="Expand player"
        onCollapsedClick={vi.fn()}
        title="track.mp3"
        subtitle="Now playing"
        waveform={createIdleWaveform()}
        progressLeftLabel="0:10"
        progressRightLabel="1:20"
        progressValue={10}
        progressMax={80}
        seekAriaLabel="Seek audio"
        onSeek={vi.fn()}
        isPlaying
        onTogglePlayPause={vi.fn()}
        onStepBack={vi.fn()}
        stepBackLabel="Back 10 seconds"
        stepBackContent="−10s"
        onStepForward={vi.fn()}
        stepForwardLabel="Forward 10 seconds"
        stepForwardContent="+10s"
        onStop={vi.fn()}
      />,
    );
    expect(expandedHtml).toContain("track.mp3");
    expect(expandedHtml).toContain("0:10");
    expect(expandedHtml).toContain("1:20");
    expect(expandedHtml).toContain('aria-label="Minimize player"');
    expect(expandedHtml).toContain("audio-wave-bar");
  });
});
