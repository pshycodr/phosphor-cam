import {
  AudioSampleSink,
  AudioSampleSource,
  EncodedAudioPacketSource,
  EncodedPacketSink,
  Quality,
  canEncodeAudio,
  type AudioCodec,
  type Input,
} from "mediabunny";

import { throwIfCanceled } from "./cancel";

type AudioTrack = NonNullable<
  Awaited<ReturnType<Input["getPrimaryAudioTrack"]>>
>;

export interface AudioPlan {
  source: AudioSampleSource | EncodedAudioPacketSource;
  track: AudioTrack;
}

/**
 * Add an audio track that either passes encoded packets through or re-encodes
 * decoded samples, whichever the target codec allows.
 */
export async function addAudioTrack(
  input: Input,
  output: {
    addAudioTrack: (
      source: AudioSampleSource | EncodedAudioPacketSource
    ) => void;
  },
  codec: AudioCodec
): Promise<AudioPlan | null> {
  const track = await input.getPrimaryAudioTrack();
  if (!track) return null;

  const sourceCodec = await track.getCodec();
  let source: AudioSampleSource | EncodedAudioPacketSource;

  if (sourceCodec === codec) {
    source = new EncodedAudioPacketSource(codec);
  } else if ((await track.canDecode()) && (await canEncodeAudio(codec))) {
    source = new AudioSampleSource({
      codec,
      quality: new Quality({ bitrate: 128e3 }),
    });
  } else {
    throw new Error(
      "This browser can't carry the audio track into this format. Choose Mute and export again."
    );
  }

  output.addAudioTrack(source);
  return { source, track };
}

/** Write every audio packet or sample, rebased to the export timeline. */
export async function writeAudio(
  plan: AudioPlan,
  start: number,
  end: number,
  signal: AbortSignal
) {
  const { source, track } = plan;

  if (source instanceof EncodedAudioPacketSource) {
    const packets = new EncodedPacketSink(track);
    for await (const packet of packets.packets()) {
      throwIfCanceled(signal);
      await source.add(packet.clone({ timestamp: packet.timestamp - start }));
    }
    return;
  }

  const samples = new AudioSampleSink(track);
  for await (const sample of samples.samples(start, end)) {
    throwIfCanceled(signal);
    sample.setTimestamp(sample.timestamp - start);
    try {
      await source.add(sample);
    } finally {
      sample.close();
    }
  }
}
