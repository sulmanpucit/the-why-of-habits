/**
 * Conversation-format sample reels (quick 261222-ugl). Owner-facing prototypes only: nothing in
 * the daily pipeline renders these. Duration comes from public/proto/ghosting/dialogue.json.
 */
import React from "react";
import { Composition, Folder } from "remotion";
import { calcChat, chatDefaults, ChatReel } from "./ChatReel";
import { calcDuo, duoDefaults, DuoReel } from "./DuoReel";
import { calcPodcast, podcastDefaults, PodcastReel } from "./PodcastReel";
import { calcCozy, cozyDefaults, CozyReel } from "./cozy/CozyReel";
import { SkitPreview } from "./skit/SkitScene";
import { PuppetReel, calcPuppet, puppetDefaults } from "./puppet/PuppetReel";
import { ToyStill } from "./toy/ToyStage";

export const PrototypeCompositions: React.FC = () => (
  <Folder name="Prototypes">
    <Composition
      id="ProtoDuo"
      component={DuoReel}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={90}
      defaultProps={duoDefaults}
      calculateMetadata={calcDuo}
    />
    <Composition
      id="ProtoChat"
      component={ChatReel}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={90}
      defaultProps={chatDefaults}
      calculateMetadata={calcChat}
    />
    <Composition
      id="ProtoPodcast"
      component={PodcastReel}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={90}
      defaultProps={podcastDefaults}
      calculateMetadata={calcPodcast}
    />
    <Composition
      id="ProtoCozy"
      component={CozyReel}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={90}
      defaultProps={cozyDefaults}
      calculateMetadata={calcCozy}
    />
    <Composition
      id="ProtoSkitPreview"
      component={SkitPreview}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={1}
      defaultProps={{ env: "kitchen", look: "bob-cardigan" }}
    />
    <Composition
      id="ProtoPuppet"
      component={PuppetReel}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={90}
      defaultProps={puppetDefaults}
      calculateMetadata={calcPuppet}
    />
    <Composition id="ProtoToyStill" component={ToyStill} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ shot: "wide" as const }} />
  </Folder>
);
