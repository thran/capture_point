import { redirect } from 'next/navigation';

export default function OldCapturePage({ params }: { params: { pointCode: string } }) {
  redirect(`/capture/${params.pointCode}`);
}
