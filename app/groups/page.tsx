import GroupsIndex from "@/components/company/GroupsIndex";
import { groupsIndexMetadata } from "@/lib/metadata";

export const metadata = groupsIndexMetadata("en");

export default function Page() {
    return <GroupsIndex lang="en" />;
}
