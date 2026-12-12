package com.fixmate.gateway;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cloud.netflix.eureka.RestTemplateTimeoutProperties;
import org.springframework.cloud.netflix.eureka.http.DefaultEurekaClientHttpRequestFactorySupplier;
import org.springframework.cloud.netflix.eureka.http.EurekaClientHttpRequestFactorySupplier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "registry.password")
public class RegistryClientConfig {
    // Keep credentials out of service URLs, discovery metadata and connection logs.
    @Bean
    EurekaClientHttpRequestFactorySupplier registryRequestFactory(
            RestTemplateTimeoutProperties timeouts, @Value("${registry.password}") String password) {
        var delegate = new DefaultEurekaClientHttpRequestFactorySupplier(timeouts);
        return (context, verifier) -> {
            var factory = delegate.get(context, verifier);
            return (uri, method) -> {
                var request = factory.createRequest(uri, method);
                request.getHeaders().setBasicAuth("registry", password);
                return request;
            };
        };
    }
}
