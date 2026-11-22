/**
 * Route the element's audio into the canvas stream through Web Audio, so the
 * recorder receives a single stream with both tracks.
 */
export async function captureAudio(
  video: HTMLVideoElement,
  stream: MediaStream
): Promise<AudioContext> {
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioContextClass) {
    throw new Error(
      "This browser can't capture audio. Choose Mute and export again."
    );
  }

  try {
    const context = new AudioContextClass();
    await context.resume();
    const node = context.createMediaElementSource(video);
    const destination = context.createMediaStreamDestination();
    node.connect(destination);
    const track = destination.stream.getAudioTracks()[0];
    if (track) stream.addTrack(track);
    return context;
  } catch (err) {
    console.warn("[Studio] Audio capture failed", err);
    throw new Error(
      "This browser can't capture the video's audio. Choose Mute and export again."
    );
  }
}
