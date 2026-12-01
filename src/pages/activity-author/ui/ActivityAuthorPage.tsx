import { PostReadingWorkshop } from '@/widgets/activity-workshop';
export type ActivityAuthorPageProps = { childName?: string; sceneImages?: { scene1?: string; scene2?: string } };
export function ActivityAuthorPage({ childName }: ActivityAuthorPageProps) { return <PostReadingWorkshop activity="AUTHOR" childName={childName} />; }
