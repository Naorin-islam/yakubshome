"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageIcon, Play, Trash2, Upload } from "lucide-react";
import { ErrorAlert, Modal } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { preparePhoto } from "@/lib/photo";
import { mediaService } from "@/services";
import type { Room, RoomMedia } from "@/types";

function Photo({ src, alt, className }: { src: string; alt: string; className: string }) {
  // Uploaded files come from the API, already resized.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className={className} />;
}

/** Photos and videos of one available room, one at a time with thumbnails. */
export function RoomGallery({ room }: { room: Pick<Room, "roomNumber" | "media"> }) {
  const [index, setIndex] = useState(0);
  const { media } = room;

  if (media.length === 0) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-xl bg-gray-100 text-sm text-gray-500">
        <ImageIcon size={28} /> No photos yet
      </div>
    );
  }

  const current = media[Math.min(index, media.length - 1)];
  const url = mediaService.publicUrl(current);
  const step = (by: number) => setIndex((index + by + media.length) % media.length);
  const arrow = "absolute top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80";

  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-black">
        {current.type === "VIDEO" ? (
          <video key={current.id} src={url} controls playsInline preload="metadata" className="h-full w-full object-contain" />
        ) : (
          <a href={url} target="_blank" rel="noreferrer" title="Open full size">
            <Photo src={url} alt={`Room ${room.roomNumber}, photo ${index + 1}`} className="h-full w-full object-contain" />
          </a>
        )}
        {media.length > 1 && (
          <>
            <button type="button" aria-label="Previous" onClick={() => step(-1)} className={`${arrow} left-2`}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label="Next" onClick={() => step(1)} className={`${arrow} right-2`}>
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>
      {media.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto p-0.5">
          {media.map((item, i) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Show ${item.type === "VIDEO" ? "video" : "photo"} ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black text-white ${
                item.id === current.id ? "outline-2 outline-emerald-600" : "opacity-70 hover:opacity-100"
              }`}
            >
              {item.type === "VIDEO" ? (
                <Play size={18} />
              ) : (
                <Photo src={mediaService.publicUrl(item)} alt="" className="h-full w-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Owner dialog to add and delete a room's photos and videos. */
export function MediaManager({
  room,
  onClose,
  onChange,
}: {
  room: Room;
  onClose: () => void;
  onChange: (media: RoomMedia[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [media, setMedia] = useState(room.media);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  function apply(next: RoomMedia[]) {
    setMedia(next);
    onChange(next);
  }

  async function upload(files: File[]) {
    setError("");
    const failed: string[] = [];
    let next = media;
    for (const [i, file] of files.entries()) {
      const label = `Uploading ${i + 1} of ${files.length}`;
      setProgress(label);
      try {
        const ready = file.type.startsWith("image/") ? await preparePhoto(file, { maxSide: 1920 }) : file;
        const added = await mediaService.upload(room.id, ready, (percent) =>
          setProgress(`${label} (${percent}%)`)
        );
        next = [...next, added];
        apply(next);
      } catch (err) {
        failed.push(`${file.name}: ${errorMessage(err)}`);
      }
    }
    setProgress("");
    setError(failed.join(" · "));
  }

  async function remove(item: RoomMedia) {
    if (!window.confirm("Delete this file? This cannot be undone.")) return;
    setError("");
    try {
      await mediaService.remove(item.id);
      apply(media.filter((m) => m.id !== item.id));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Modal
      title={`Room ${room.roomNumber}: Photos & Videos`}
      description={
        room.status === "AVAILABLE"
          ? "Visitors can see these on the homepage. The first photo is the main one."
          : "Visitors will see these once the room is available."
      }
      onClose={() => !progress && onClose()}
      size="lg"
    >
      <input
        ref={input}
        type="file"
        multiple
        accept="image/*,video/mp4,video/quicktime,video/webm"
        className="hidden"
        aria-label="Choose photos or videos"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void upload(files);
        }}
      />
      <button
        type="button"
        disabled={Boolean(progress)}
        onClick={() => input.current?.click()}
        className="flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed border-gray-200 p-6 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
      >
        <Upload size={22} />
        {progress || "Add photos or videos"}
        <span className="text-xs font-normal text-gray-500">
          JPG, PNG, WebP · MP4, MOV, WebM up to 100 MB · 20 files per room
        </span>
      </button>

      <div className="mt-4">
        <ErrorAlert message={error} />
      </div>

      {media.length === 0 ? (
        <p className="mt-4 text-center text-sm text-gray-500">No photos or videos yet.</p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {media.map((item, i) => (
            <div key={item.id} className="relative aspect-video overflow-hidden rounded-xl bg-black">
              {item.type === "VIDEO" ? (
                <video src={mediaService.ownerUrl(item)} controls playsInline preload="metadata" className="h-full w-full object-contain" />
              ) : (
                <Photo src={mediaService.ownerUrl(item)} alt={`Room ${room.roomNumber}, photo ${i + 1}`} className="h-full w-full object-cover" />
              )}
              <button
                type="button"
                title="Delete"
                aria-label={`Delete file ${i + 1}`}
                disabled={Boolean(progress)}
                onClick={() => remove(item)}
                className="absolute right-2 top-2 rounded-lg bg-red-600 p-2 text-white hover:bg-red-700 disabled:opacity-50"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
