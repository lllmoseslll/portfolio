import { DocumentTextIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";

export const Skill = defineType({
  name: "skill",
  title: "Skill",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({
      name: "Title",
      title: "Title",
      description: "Title of the skill",
      type: "string",
    }),
    defineField({
      name: "progress",
      title: "Progress",
      type: "number",
      description: "Progress of the skill from 0 to 100",
      validation: (Rule) => Rule.min(0).max(100),
    }),
    defineField({
      name: "image",
      title: "Image",
      type: "image",
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: "category",
      title: "Category",
      description:
        "The group this tool sits in on the Skills section. A tool with no category is listed under More tools.",
      type: "string",
      options: {
        list: [
          { title: "UI/UX design", value: "UI/UX design" },
          { title: "Frontend", value: "Frontend" },
          { title: "Backend", value: "Backend" },
          { title: "AI", value: "AI" },
          { title: "DevOps", value: "DevOps" },
        ],
      },
    }),
  ],
});
