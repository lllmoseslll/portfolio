import { DocumentTextIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";

export const Experience = defineType({
  name: "experience",
  title: "Experience",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({
      name: "jobTitle",
      title: "JobTitle",
      type: "string",
    }),
    defineField({
      name: "company",
      title: "Company",
      type: "string",
    }),
    defineField({
      name: "companyImage",
      title: "CompanyImage",
      type: "image",
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: "dateStarted",
      title: "DateStarted",
      type: "date",
    }),
    defineField({
      name: "dateEnded",
      title: "DateEnded",
      type: "date",
    }),
    defineField({
      name: "isCurrentlyWorkingHere",
      title: "IsCurrentlyWorkingHere",
      type: "boolean",
    }),
    defineField({
      name: "technologies",
      title: "Technologies",
      type: "array",
      of: [{ type: "reference", to: { type: "skill" } }],
    }),
    defineField({
      name: "points",
      title: "Points",
      type: "array",
      of: [{ type: "string" }],
    }),
    defineField({
      name: "summary",
      title: "Summary",
      description:
        "One sentence about the role, shown on its row in the Experience section. If empty, the first of the points above is shown instead.",
      type: "string",
    }),
    defineField({
      name: "location",
      title: "Location",
      description:
        "City or country, shown on the role's place line after the company. Hidden when empty.",
      type: "string",
    }),
    defineField({
      name: "workMode",
      title: "WorkMode",
      description:
        "Shown on the role's place line after the location. Hidden when empty.",
      type: "string",
      options: {
        list: [
          { title: "Remote", value: "Remote" },
          { title: "Hybrid", value: "Hybrid" },
          { title: "On-site", value: "On-site" },
          { title: "Remote / Hybrid", value: "Remote / Hybrid" },
        ],
      },
    }),
  ],
});
