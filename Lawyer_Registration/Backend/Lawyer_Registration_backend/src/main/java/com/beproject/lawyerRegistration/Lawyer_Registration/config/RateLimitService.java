package com.beproject.lawyerRegistration.Lawyer_Registration.config;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RateLimitService {

    private final RateLimitProperties properties;
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    public RateLimitService(RateLimitProperties properties) {
        this.properties = properties;
    }

    public boolean tryConsume(String clientKey, RateLimitTier tier) {
        if (!properties.isEnabled()) {
            return true;
        }
        String key = clientKey + ":" + tier.name();
        Bucket bucket = buckets.computeIfAbsent(key, ignored -> createBucket(tier));
        return bucket.tryConsume(1);
    }

    public int limitFor(RateLimitTier tier) {
        return tier == RateLimitTier.AUTH ? properties.getAuthPerMinute() : properties.getWritePerMinute();
    }

    private Bucket createBucket(RateLimitTier tier) {
        int limit = limitFor(tier);
        Bandwidth bandwidth = Bandwidth.builder()
                .capacity(limit)
                .refillGreedy(limit, Duration.ofMinutes(1))
                .build();
        return Bucket.builder().addLimit(bandwidth).build();
    }
}
