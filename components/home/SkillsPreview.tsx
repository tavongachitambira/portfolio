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
    // Two folders across on a phone too, and smaller ones. The gaps and the row height follow the height of the screen
    // (svh, clamped), so the block fits one screen (the home page shows one at a time) on a 600px-tall laptop window as
    // well as on a 1080p monitor, and the rows never overlap the heading above or the link below.
    // Was: "grid grid-cols-2 gap-x-3 gap-y-10 pt-8 sm:gap-x-6 sm:gap-y-20 sm:pt-12" with rows "min-h-32 sm:min-h-48":
    // 650px of content, taller than the screen on a short window, so the heading ended up jammed under the top bar.
    <div className="grid grid-cols-2 gap-x-3 gap-y-[clamp(1.25rem,5.5svh,5rem)] pt-[clamp(0.25rem,2.5svh,3rem)] sm:gap-x-6">
      {skillGroups.slice(0, SKILLS_PREVIEW_GROUPS).map((group, i) => (
        <div
          key={group.id}
          className="flex min-h-[clamp(7.5rem,19svh,12rem)] items-end justify-center"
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
