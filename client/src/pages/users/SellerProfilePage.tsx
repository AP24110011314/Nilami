import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router';
import { apiClient, type SellerReputation } from '../../api/client.js';
import { Star, ShieldCheck, ArrowLeft, Loader2, Award, MessageSquare } from 'lucide-react';

interface SellerReviewItem {
  id: string;
  auctionId: string;
  reviewerMasked: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export const SellerProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [reputation, setReputation] = useState<SellerReputation | null>(null);
  const [reviews, setReviews] = useState<SellerReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      apiClient.getSellerReputation(id),
      apiClient.getSellerReviews(id, 1, 20),
    ])
      .then(([repRes, revRes]) => {
        if (!active) return;
        setReputation(repRes);
        setReviews(Array.isArray(revRes.reviews) ? revRes.reviews : []);
      })
      .catch(() => {
        if (!active) return;
        setError('Seller profile could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-nilami-green-dark animate-spin mx-auto motion-reduce:animate-none" />
        <p className="text-xs font-semibold text-nilami-text-muted">Loading seller profile...</p>
      </div>
    );
  }

  if (error || !reputation) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-nilami-sand-surface rounded-3xl border border-nilami-border text-center space-y-4">
        <h1 className="font-display font-bold text-xl text-nilami-text">Seller Not Found</h1>
        <p className="text-xs text-nilami-text-muted">{error || 'No reputation profile available.'}</p>
        <Link
          to="/auctions"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-nilami-green-dark text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Browse Lots</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <Link
        to="/auctions"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-nilami-text-muted hover:text-nilami-green-dark transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Marketplace</span>
      </Link>

      <div className="bg-nilami-sand-surface rounded-3xl p-6 sm:p-8 border border-nilami-border shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-nilami-green-dark text-white flex items-center justify-center font-display font-black text-2xl">
            {reputation.name.charAt(0).toUpperCase()}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-black text-2xl text-nilami-text">
                {reputation.name}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-nilami-green-subtle text-nilami-green-dark border border-nilami-border-strong">
                <Award className="w-3.5 h-3.5" />
                <span>{reputation.tier}</span>
              </span>
              {reputation.isVerifiedSeller && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-nilami-tan text-nilami-text border border-nilami-border">
                  <ShieldCheck className="w-3.5 h-3.5 text-nilami-green-dark" />
                  <span>Verified</span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-nilami-text-secondary">
              <span className="flex items-center gap-1 font-bold text-nilami-warning-dark">
                <Star className="w-4 h-4 fill-current" />
                {reputation.ratingAvg > 0 ? reputation.ratingAvg.toFixed(1) : 'No ratings yet'}
                {reputation.ratingCount > 0 && (
                  <span className="text-nilami-text-muted font-normal">
                    ({reputation.ratingCount} {reputation.ratingCount === 1 ? 'review' : 'reviews'})
                  </span>
                )}
              </span>
              <span className="font-semibold">{reputation.salesCount} completed sales</span>
            </div>
          </div>
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-nilami-green-dark" />
          <h2 className="font-display font-bold text-lg text-nilami-text">
            Verified Buyer Reviews ({reviews.length})
          </h2>
        </div>

        {reviews.length === 0 ? (
          <div className="p-10 bg-nilami-sand-surface rounded-3xl border border-nilami-border text-center text-xs text-nilami-text-muted">
            This seller has no buyer reviews yet.
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-nilami-sand-surface rounded-2xl p-5 border border-nilami-border shadow-sm space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs text-nilami-text">
                      {rev.reviewerMasked}
                    </span>
                    <div className="flex items-center gap-0.5 text-nilami-warning-dark">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                  <span className="text-[11px] text-nilami-text-muted">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {rev.comment && (
                  <p className="text-xs text-nilami-text-secondary leading-relaxed">{rev.comment}</p>
                )}
                <Link
                  to={`/auctions/${rev.auctionId}`}
                  className="inline-block text-[11px] font-bold text-nilami-green-dark hover:underline"
                >
                  View Auction Lot
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
