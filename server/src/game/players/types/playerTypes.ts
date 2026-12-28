export interface Player {
  id: string;
  name: string;
}

export type PlayerProblem = 'invalidName' | 'nameTaken';
