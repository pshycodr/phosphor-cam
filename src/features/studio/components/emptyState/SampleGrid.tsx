import { useState } from "react";
import toast from "react-hot-toast";

import { Film, Loader2 } from "lucide-react";

import { getSampleVideoUrl, loadStudioVideo } from "../../media/videoSource";
import { useStudioStore } from "../../store/studioStore";
import { loadBoundedStudioImage } from "../../utils/imageSource";

const SAMPLES = [
  { title: "Clock Tower", url: "/studio/img1.jpg" },
  { title: "Flower", url: "/studio/img2.jpg" },
  { title: "People sitting", url: "/studio/img3.jpg" },
];

const SAMPLE_VIDEO = {
  title: "Test pattern",
  poster: "/studio/sample-video-poster.jpg",
  meta: "00:04 · silent",
};

/** Bundled, license-clean samples: three photos and a short test clip. */
export function SampleGrid({ onLoaded }: { onLoaded: () => void }) {
  const loadImage = useStudioStore((s) => s.loadImage);
  const loadVideo = useStudioStore((s) => s.loadVideo);
  const [isLoadingVideo, setIsLoadingVideo] = useState(false);

  const loadSample = async (url: string, title: string) => {
    try {
      const source = await loadBoundedStudioImage(url);
      loadImage(null, source.url, `${title}.png`, source.width, source.height);
      onLoaded();
    } catch {
      toast.error("Could not load sample image");
    }
  };

  const loadVideoSample = async () => {
    if (isLoadingVideo) return;
    setIsLoadingVideo(true);

    try {
      const video = await loadStudioVideo(getSampleVideoUrl(), {
        isSample: true,
        name: "Test pattern",
      });
      loadVideo(video);
      onLoaded();
    } catch (err) {
      console.error("Could not load sample video", err);
      toast.error("This browser could not play the sample video");
    } finally {
      setIsLoadingVideo(false);
    }
  };

  return (
    <div className="mt-8">
      <div className="flex items-center gap-3">
        <span className="font-mono text-[9px] tracking-[0.18em] text-faint uppercase">
          Samples
        </span>
        <span aria-hidden="true" className="h-px flex-1 bg-line/70" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={loadVideoSample}
          disabled={isLoadingVideo}
          aria-busy={isLoadingVideo}
          className="press group col-span-2 flex items-center gap-3 overflow-hidden rounded-lg border border-line/80 bg-ink-2/60 p-1.5 text-left hover:border-line-strong disabled:opacity-60"
        >
          <span className="relative block h-16 w-28 shrink-0 overflow-hidden rounded bg-ink-3">
            <img
              src={SAMPLE_VIDEO.poster}
              alt=""
              className="h-full w-full object-cover opacity-70 transition-opacity group-hover:opacity-100"
            />
            <span className="absolute inset-0 flex items-center justify-center bg-ink/30 text-paper">
              {isLoadingVideo ? (
                <Loader2
                  size={16}
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Film size={16} aria-hidden="true" />
              )}
            </span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[11px] text-muted group-hover:text-paper">
              {SAMPLE_VIDEO.title}
            </span>
            <span className="mt-0.5 block font-mono text-[9px] text-faint tabular-nums">
              VIDEO · {SAMPLE_VIDEO.meta}
            </span>
          </span>
        </button>

        {SAMPLES.map(({ title, url }) => (
          <button
            key={url}
            type="button"
            onClick={() => loadSample(url, title)}
            className="press group overflow-hidden rounded-lg border border-line/80 bg-ink-2/60 p-1 text-left hover:border-line-strong"
          >
            <img
              src={url}
              alt=""
              className="h-16 w-full rounded object-cover opacity-70 transition-opacity group-hover:opacity-100"
            />
            <span className="mt-1.5 block truncate px-0.5 text-[9px] text-faint group-hover:text-muted">
              {title}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
