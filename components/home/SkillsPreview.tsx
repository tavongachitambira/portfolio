"use client"

import { useEffect, useState } from "react"

import FolderFloat from "@/components/FolderFloat"
import { useIsMobile } from "@/hooks/useIsMobile"
import { SKILLS_PREVIEW_GROUPS, skillGroups } from "@/lib/data/skills"

/* A compact interactive preview of the stack. */
export function SkillsPreview() {
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const isMobile = useIsMobile()

  useEffect(() => {
    setOpenGroup(null)
  }, [isMobile])

  return (
    // Two folders across on a phone too, and smaller ones, so the block fits one screen (the home page shows one block
    // at a time). Was: "grid gap-x-6 gap-y-20 pt-12 sm:grid-cols-2", four folders in a column, three screens tall.
    <div className="grid grid-cols-2 gap-x-3 gap-y-10 pt-8 sm:gap-x-6 sm:gap-y-20 sm:pt-12">
      {skillGroups.slice(0, SKILLS_PREVIEW_GROUPS).map((group, i) => (
        <div
          key={group.id}
          className="flex min-h-32 items-end justify-center sm:min-h-48"
        >
          <FolderFloat
            key={`${isMobile ? "mobile" : "desktop"}-${group.id}`}
            items={group.items.map((skill) => ({
              label: `${skill.name}${skill.learning ? " · learning" : ""}`,
            }))}
            label={group.title}
            sublabel={`${group.items.length} skills`}
            trigger={isMobile ? "click" : "hover"}
            closeOnSelect
            open={openGroup === group.id}
            onOpenChange={(open) => setOpenGroup(open ? group.id : null)}
            physics
            drift={0.5}
            folderColor={["#8d5b5b", "#705a84", "#557b78", "#9a7149"][i]}
            frontColor={["#b6736d", "#8d76a0", "#679a93", "#bd8a57"][i]}
            paperColor="#f5f5f5"
            itemColor="#f5f5f5"
            itemTextColor="#18181b"
            labelColor="#f5f5f5"
            width={isMobile ? 148 : 170}
            height={isMobile ? 114 : 130}
            radius={14}
            spread={isMobile ? 200 : 250}
            lift={26}
            tilt={8}
            flapAngle={34}
            restAngle={16}
            openDuration={520}
            stagger={45}
            bounce={0.3}
          />
        </div>
      ))}
    </div>
  )
}
