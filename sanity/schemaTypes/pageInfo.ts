import { DocumentTextIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";

export const pageInfo = defineType({
  name: "pageInfo",
  title: "PageInfo",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({
      name: "name",
      title: "Name",
      type: "string",
    }),
    defineField({
      name: "role",
      title: "Role",
      type: "string",
    }),
    defineField({
      name: "heroImage",
      title: "HeroImage",
      type: "image",
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: "backgroundInformation",
      title: "BackgroundInformation",
      type: "string",
    }),
    defineField({
      name: "profilePic",
      title: "ProfilePic",
      type: "image",
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: "phoneNumber",
      title: "PhoneNumber",
      type: "string",
    }),
    defineField({
      name: "email",
      title: "Email",
      type: "string",
    }),
    defineField({
      name: "address",
      title: "Address",
      type: "string",
    }),
    defineField({
      name: "intro",
      title: "Intro",
      description:
        "One or two sentences under the headline in the hero. Hidden when empty.",
      type: "text",
      rows: 3,
    }),
    defineField({
      name: "heroMeta",
      title: "HeroMeta",
      description:
        "Short facts shown after the address on the hero's meta line, for example a time zone or the languages you speak. One per entry. Hidden when empty.",
      type: "array",
      of: [{ type: "string" }],
    }),
    defineField({
      name: "stats",
      title: "Stats",
      description:
        "The figures along the bottom of the hero: a value, an optional unit (for example %), a label and a one-line note. Hidden when empty.",
      type: "array",
      of: [
        {
          type: "object",
          name: "stat",
          fields: [
            defineField({ name: "value", title: "Value", type: "string" }),
            defineField({
              name: "unit",
              title: "Unit",
              description: "Optional, shown beside the value, for example %.",
              type: "string",
            }),
            defineField({ name: "label", title: "Label", type: "string" }),
            defineField({ name: "note", title: "Note", type: "string" }),
          ],
          preview: {
            select: { title: "label", subtitle: "value" },
          },
        },
      ],
    }),
    defineField({
      name: "credentials",
      title: "Credentials",
      description:
        "Degrees, certificates and courses listed in the About section. Hidden when empty.",
      type: "array",
      of: [
        {
          type: "object",
          name: "credential",
          fields: [
            defineField({
              name: "kind",
              title: "Kind",
              type: "string",
              options: {
                list: [
                  { title: "Degree", value: "Degree" },
                  { title: "Certificate", value: "Certificate" },
                  { title: "Course", value: "Course" },
                ],
              },
            }),
            defineField({ name: "title", title: "Title", type: "string" }),
            defineField({
              name: "issuer",
              title: "Issuer",
              description: "The school or platform that awarded it.",
              type: "string",
            }),
          ],
          preview: {
            select: { title: "title", subtitle: "issuer" },
          },
        },
      ],
    }),
    defineField({
      name: "experienceIntro",
      title: "ExperienceIntro",
      description:
        "A sentence or two above the job list in the Experience section. Hidden when empty.",
      type: "text",
      rows: 3,
    }),
    defineField({
      name: "industries",
      title: "Industries",
      description:
        "The industries you have worked in, shown beside the job list in the Experience section. Hidden when empty.",
      type: "array",
      of: [
        {
          type: "object",
          name: "industry",
          fields: [
            defineField({ name: "label", title: "Label", type: "string" }),
            defineField({
              name: "line",
              title: "Line",
              description: "One line under the label.",
              type: "string",
            }),
            defineField({
              name: "icon",
              title: "Icon",
              type: "string",
              options: {
                list: [
                  { title: "Football", value: "football" },
                  { title: "Banking", value: "banking" },
                  { title: "Hospitality", value: "hospitality" },
                  { title: "Other", value: "other" },
                ],
              },
            }),
          ],
          preview: {
            select: { title: "label", subtitle: "line" },
          },
        },
      ],
    }),
    defineField({
      name: "tagline",
      title: "Tagline",
      description:
        "One line used in the footer and in the page description. Hidden when empty.",
      type: "string",
    }),
    defineField({
      name: "resume",
      title: "Resume",
      description:
        "A PDF of your resume. The hero's Download resume button appears only when one is uploaded.",
      type: "file",
      options: { accept: "application/pdf" },
    }),
    defineField({
      name: "socials",
      title: "Socials",
      type: "array",
      of: [{ type: "reference", to: { type: "social" } }],
    }),
  ],

});
