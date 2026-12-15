export type CharacterData = {
  classId?: string;
  speciesId?: string;
  backgroundId?: string;
  abilityScores?: {
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
  };
  skills?: string[];
  spells?: string[];
  equipment?: string[];
};

export type Character = {
  id: string;
  owner_id: string;
  name: string;
  level: number;
  class_summary: string;
  species: string;
  character_data: CharacterData;
  schema_version: number;
  created_at: string;
  updated_at: string;
};

export type NewCharacter = {
  name: string;
  level?: number;
  class_summary?: string;
  species?: string;
  character_data?: CharacterData;
};
