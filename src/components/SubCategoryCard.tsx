import Link from 'next/link';
import Image from 'next/image';
import { cdn } from '@/lib/img';
import { IconArrow } from './Icons';

interface Props { href: string; name: string; imageUrl?: string; count: number; }

export default function SubCategoryCard({ href, name, imageUrl, count }: Props) {
  return (
    <Link className="cat6" href={href}>
      <div className="cat6-img-wrap">
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          {imageUrl && (
            <Image src={cdn(imageUrl, 800)} alt={name} fill sizes="(max-width: 1024px) 50vw, 25vw" style={{ objectFit: 'contain' }} />
          )}
        </div>
      </div>
      <div className="cat6-body">
        <h3 style={{ flex: 1 }}>{name}</h3>
        <span className="cat6-foot">
          {count} {count === 1 ? 'product' : 'products'} <IconArrow />
        </span>
      </div>
    </Link>
  );
}
