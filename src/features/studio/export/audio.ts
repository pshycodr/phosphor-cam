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

/** The chosen container cannot carry this file's audio in this browser. */
export class AudioCarryError extends Error {
  constructor() {
    super(
      "This browser can't carry the audio into this format. Choose Mute and export again."
    );
    this.name = "AudioCarryError";
  }
}

/** Packets can be copied only when the codec and decoder config line up. */
async function canPassthrough(track: AudioTrack, codec: AudioCodec) {
  if ((await track.getCodec()) !== codec) return false;
  return (await track.getDecoderConfig()) !== null;
}

/**
 * True when the file's audio can reach the target codec, either by passing the
 * existing packets through or by re-encoding them.
 */
export async function canCarryAudio(
  input: Input,
  codec: AudioCodec
): Promise<boolean> {
  const track = await input.getPrimaryAudioTrack();
  if (!track) return true;
  if (await canPassthrough(track, codec)) return true;
  if (!(await track.canDecode())) return false;
  return canEncodeAudio(codec).catch(() => false);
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

  let source: AudioSampleSource | EncodedAudioPacketSource;

  if (await canPassthrough(track, codec)) {
    source = new EncodedAudioPacketSource(codec);
  } else if ((await track.canDecode()) && (await canEncodeAudio(codec))) {
    source = new AudioSampleSource({
      codec,
      quality: new Quality({ bitrate: 128e3 }),
    });
  } else {
    throw new AudioCarryError();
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
    const config = await track.getDecoderConfig();
    if (!config) throw new AudioCarryError();

    let first = true;
    const packets = new EncodedPacketSink(track);
    for await (const packet of packets.packets()) {
      throwIfCanceled(signal);
      await source.add(
        packet.clone({ timestamp: packet.timestamp - start }),
        first ? { decoderConfig: config } : undefined
      );
      first = false;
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
