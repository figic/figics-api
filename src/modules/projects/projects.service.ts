import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto.js';
import { DomainEvents, OrganizationDeletedPayload } from '../../common/events.js';
import { isDuplicateKey } from '../../common/mongo.js';
import { cursorPaginate } from '../../common/pagination.js';
import { presentOne } from '../../common/present.js';
import { assertSlug, slugify } from '../../common/slug.js';
import { CreateProjectDto, ProjectResponseDto, UpdateProjectDto } from './dto/project.dto.js';
import { Project, ProjectDocument } from './schemas/project.schema.js';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectModel(Project.name) private readonly projects: Model<ProjectDocument>,
    private readonly events: EventEmitter2,
  ) {}

  async create(orgId: string, userId: string, dto: CreateProjectDto): Promise<ProjectResponseDto> {
    const slug = dto.slug ? assertSlug(dto.slug) : slugify(dto.name);
    try {
      const project = await this.projects.create({
        orgId,
        name: dto.name.trim(),
        slug,
        status: 'active',
        createdBy: userId,
      });
      await this.events.emitAsync(DomainEvents.projectCreated, {
        orgId,
        projectId: project.id,
      });
      return this.present(project.toObject());
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('A project with that slug already exists');
      }
      throw error;
    }
  }

  list(orgId: string, query: CursorPageQueryDto) {
    return cursorPaginate(this.projects, { orgId }, query);
  }

  async get(orgId: string, projectId: string): Promise<ProjectResponseDto> {
    const project = await this.projects.findOne({ _id: projectId, orgId }).lean().exec();
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    return this.present(project);
  }

  async update(orgId: string, projectId: string, dto: UpdateProjectDto): Promise<ProjectResponseDto> {
    const project = await this.projects
      .findOneAndUpdate({ _id: projectId, orgId }, dto, { new: true })
      .lean()
      .exec();
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    return this.present(project);
  }

  async remove(orgId: string, projectId: string) {
    const project = await this.projects.findOneAndDelete({ _id: projectId, orgId }).exec();
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    await this.events.emitAsync(DomainEvents.projectDeleted, { orgId, projectId });
    return { deleted: true };
  }

  async findInOrg(orgId: string, projectId: string) {
    const project = await this.projects.findOne({ _id: projectId, orgId }).lean().exec();
    if (!project) {
      return null;
    }
    return {
      id: String(project._id),
      name: project.name,
      slug: project.slug,
      status: project.status,
    };
  }

  async findById(projectId: string) {
    const project = await this.projects.findById(projectId).lean().exec();
    return project ? this.present(project) : null;
  }

  async findByOrgAndSlug(orgId: string, slug: string) {
    const project = await this.projects.findOne({ orgId, slug }).lean().exec();
    return project ? this.present(project) : null;
  }

  @OnEvent(DomainEvents.organizationDeleted)
  async onOrganizationDeleted(payload: OrganizationDeletedPayload) {
    await this.projects.deleteMany({ orgId: payload.orgId }).exec();
  }

  private present(project: {
    _id?: unknown;
    id?: string;
    orgId: unknown;
    name: string;
    slug: string;
    status: ProjectResponseDto['status'];
  }): ProjectResponseDto {
    const json = presentOne(project);
    return {
      id: String(json.id),
      orgId: String(json.orgId),
      name: String(json.name),
      slug: String(json.slug),
      status: json.status as ProjectResponseDto['status'],
    };
  }
}
