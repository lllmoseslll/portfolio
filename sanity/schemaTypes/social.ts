import { DocumentTextIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";

export const Social = defineType({
  name: "social",
  title: "Social",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({
      name: "Title",
      title: "Title",
      description: "Title of the social",
      type: "string",
    }),
    defineField({
      name: "url",
      title: "Url",
      type: "url",
    }),
  ],
});
