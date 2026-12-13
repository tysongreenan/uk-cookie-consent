"use client";

import React from "react";
import { List } from "lucide-react";
import { Drawer, DrawerTrigger, DrawerContent, DrawerHeader, DrawerBody, DrawerFooter, useDrawer } from "@/components/ui/drawer";
import { TableOfContents } from "@/components/blog/table-of-contents";
import { BlogCTA } from "@/components/blog/blog-cta";
import type { BlogHeading } from "@/lib/blog/blog";

// Lives inside the Drawer so it can close it once a section is picked.
function DrawerContents({ headings }: { headings?: BlogHeading[] }) {
  const { setIsOpen } = useDrawer();
  return <TableOfContents initialHeadings={headings} onNavigate={() => setIsOpen(false)} />;
}

export function MobileTableOfContents({ headings }: { headings?: BlogHeading[] }) {
  return (
    <Drawer>
      <DrawerTrigger aria-label="On this page" className="lg:hidden fixed bottom-6 right-6 z-50 bg-foreground text-background p-3 rounded-full shadow-lg hover:bg-foreground/90 transition-colors">
        <List size={20} />
      </DrawerTrigger>

      <DrawerContent className="lg:hidden">
        <DrawerHeader>
          <h3 className="font-medium">On this page</h3>
        </DrawerHeader>

        <DrawerBody>
          <DrawerContents headings={headings} />
        </DrawerBody>

        <DrawerFooter>
          <div className="p-4">
            <BlogCTA compact />
          </div>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

