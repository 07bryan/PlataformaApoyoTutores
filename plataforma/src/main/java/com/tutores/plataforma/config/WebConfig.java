package com.tutores.plataforma.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import com.tutores.plataforma.service.AdminSessions;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final AdminSessions sessions;

    public WebConfig(AdminSessions sessions) {
        this.sessions = sessions;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(sessions).addPathPatterns("/api/**")
                .excludePathPatterns("/api/auth/login", "/api/recursos/listar",
                        "/api/materias/listar", "/api/universidades/listar");
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations("file:C:/tutores_data/uploads/");
    }
}
