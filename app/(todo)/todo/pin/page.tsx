import { redirect } from 'next/navigation';

// Liked todos now live on the board as a tab. This route stays so old links keep working.
export default function PinPage(): never {
    redirect('/?tab=likes');
}
