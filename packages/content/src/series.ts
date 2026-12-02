/** One hashtag per backlog series (TOPIC-03). A new series cannot ship without a tag. */
export const SERIES_HASHTAGS: Record<string, string> = {
  "Pets & Us": "#PetsAndUs",
  "Asking & Giving": "#AskingAndGiving",
  "Friends, Texts & Ghosts": "#FriendsAndTexts",
  "Alone, Not Lonely": "#AloneNotLonely",
  "Behind the Smile": "#BehindTheSmile",
  "Me vs. Everyone": "#MeVsEveryone",
  "Everyday Autopilot": "#EverydayAutopilot",
  "Brain Glitches": "#BrainGlitches",
};

export function seriesHashtag(series: string): string {
  const tag = SERIES_HASHTAGS[series];
  if (!tag) throw new Error(`Unknown series "${series}": add it to SERIES_HASHTAGS`);
  return tag;
}
