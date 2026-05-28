export interface Competitor {
  name: string;
  aliases: string[];
  category: "behavioral" | "video_interview" | "skills_test" | "psychometric";
  notes: string;
}

export const COMPETITORS: Competitor[] = [
  {
    name: "HireVue",
    aliases: ["HireVue", "hirevue.com"],
    category: "video_interview",
    notes: "Video interviewing + AI assessment. Closest behavioral overlap with mylynk.",
  },
  {
    name: "Mercer Mettl",
    aliases: ["Mercer Mettl", "Mettl", "mettl.com"],
    category: "psychometric",
    notes: "Behavioral + cognitive assessments. Direct overlap on values/attitude testing.",
  },
  {
    name: "Pymetrics",
    aliases: ["Pymetrics", "Harver Pymetrics"],
    category: "behavioral",
    notes: "Behavioral games for hiring. Direct competitor — same culture-fit thesis.",
  },
  {
    name: "Plum",
    aliases: ["Plum.io", "Plum talent"],
    category: "psychometric",
    notes: "Psychology-based talent assessment. Direct competitor.",
  },
  {
    name: "Harver",
    aliases: ["Harver"],
    category: "behavioral",
    notes: "Personality + behavioral assessment platform.",
  },
  {
    name: "Predictive Index",
    aliases: ["Predictive Index", "The Predictive Index"],
    category: "psychometric",
    notes: "Behavioral and cognitive assessments for hiring + management.",
  },
  {
    name: "TestGorilla",
    aliases: ["TestGorilla"],
    category: "skills_test",
    notes: "Skills + personality tests. Partial overlap on culture fit.",
  },
  {
    name: "Vervoe",
    aliases: ["Vervoe"],
    category: "skills_test",
    notes: "AI skills + behavioral assessment.",
  },
  {
    name: "HackerRank",
    aliases: ["HackerRank"],
    category: "skills_test",
    notes: "Mostly coding tests — off-category but kept to catch any behavioral signals.",
  },
  {
    name: "Codility",
    aliases: ["Codility"],
    category: "skills_test",
    notes: "Coding tests — off-category but kept.",
  },
  {
    name: "iMocha",
    aliases: ["iMocha"],
    category: "skills_test",
    notes: "Skills assessments — partial overlap if used for soft skills.",
  },
  {
    name: "eSkill",
    aliases: ["eSkill"],
    category: "skills_test",
    notes: "Skills tests — partial overlap.",
  },
];
