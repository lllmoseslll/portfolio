import { type SchemaTypeDefinition } from "sanity";
import { pageInfo } from "./pageInfo";
import { Experience } from "./experience";
import { Post } from "./post";
import { Project } from "./project";
import { Skill } from "./skills";
import { Social } from "./social";
import { Tag } from "./tag";

export const schema: { types: SchemaTypeDefinition[] } = {
  types: [Post, Tag, pageInfo, Experience, Project, Skill, Social],
};
